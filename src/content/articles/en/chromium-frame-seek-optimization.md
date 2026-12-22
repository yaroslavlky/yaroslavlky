---
title: 'How I sped up frame-by-frame seeking in Chromium'
description: 'How Chromium plays video, why frame stepping repeats decoding work, and how a guarded fast path changes it.'
cover: '/articles/chromium-frame-seek/cover.png'
published: 2026-07-23
language: en
tags: ['Chromium', 'Video', 'Performance']
---

Here's how you can ask a paused video element to show a particular frame:

<p class="code-label">JavaScript · seeking to a time</p>

```js
video.pause();
const seekFinished = new Promise((resolve) => {
  video.addEventListener('seeked', resolve, { once: true });
});
video.currentTime = targetTime;
await seekFinished;
```

For a constant frame rate, you might add `1 / fps` to the current time for each step. An editor can use this to preview effects, annotate video or export individual images. It's a seek to a time, though, so the calculation alone can't guarantee a frame index for a variable-frame-rate file or a complicated container timeline.

Now imagine changing `currentTime` from 10.000 to 10.033 seconds and repeating the operation. My academic supervisor, S. D. Mikhailyuk, measured the time this takes in [a study of HTMLVideoElement seeking](https://stepancar.github.io/articles/articles/html-video-element-seeking/). The results for Chromium and Safari looked rather different:

<figure>
  <img src="../../../articles/chromium-frame-seek/chromium-safari-comparison.png" alt="Two frame-step seek graphs: Chromium latency rises within a GOP, while Safari stays lower and flatter" loading="lazy" />
  <figcaption>The initial comparison shows a sawtooth latency pattern in Chromium. The Safari graph has no similar rise.</figcaption>
</figure>

In Chromium, the steps get progressively slower, then suddenly become fast again. I wanted to know why a series of equally small changes to `currentTime` would produce this sawtooth.

My [patch to the Chromium media pipeline](https://chromium-review.googlesource.com/c/chromium/src/+/7859833) brought the median seek time from 6.8 ms to 0.3 ms across the recorded Chromium 146 benchmark set, without changing the HTML API. To understand why it works, we'll need to look at what happens to the video between those calls.

<h2 id="task">What is a seek?</h2>

HTML has no standard next-frame method, so the application issues a full seek, even for a change of 33 ms. The clue to its cost lies in how compressed video stores images.

<h2 id="gop">A little video theory</h2>

Most video uses inter-frame compression. An I-frame can be decoded on its own. A P-frame depends on earlier reference images, and a B-frame may need images on either side. The frames between keyframes form a group of pictures (GOP).

<figure>
  <img src="../../../articles/chromium-frame-seek/gop-slide.png" alt="All-I video compared with a GOP containing I, P, and B frames" loading="lazy" />
  <figcaption>Every frame in the top row stands alone. Frames in the lower row depend on reference images within the GOP.</figcaption>
</figure>

If the decoder has lost its reference images, it must start at a suitable keyframe and decode forward. Moving to the first dependent frame is cheap; moving farther into the GOP requires more work. This is just what the latency graph suggests.

To see where the work happens, it helps to separate three things: the container, the compressed packets, and the decoded images. An MP4 container stores tracks, packets and timing information. The demuxer reads those packets, and a decoder reconstructs images using its reference frames. Because of B-frames, packets can arrive in a different order from the images you see.

<figure>
  <img src="../../../articles/chromium-frame-seek/container-packets.png" alt="MP4 diagram showing AVFormatContext, audio and video AVStream tracks, AVPacket packets, AVCodec, and AVFrame images" loading="lazy" />
  <figcaption>The container holds tracks; tracks yield compressed packets; the decoder turns those packets into frames.</figcaption>
</figure>

In FFmpeg, an open container is an `AVFormatContext`, with an `AVStream` for each track (say, H.264 and AAC). The demuxer yields compressed `AVPacket` objects. These normally have decode and presentation timestamps. A decoder configured through `AVCodec` produces `AVFrame` objects. The packets and the decoded images have their own queues: having the entire file in memory doesn't mean we have the frame we want.

If we reset the decoder at every step, a series of steps within one GOP can involve something like 1 + 2 + 3 decodes and so on. The cost resets at the next GOP. Over an entire video, for `N` steps and an average dependency chain of length `G`, a rough estimate of that work is `O(N · G)`, not `O(N²)`. More frequent keyframes make the standard seek cheaper, at the cost of larger files and transcoding.

<h2 id="architecture">Where Chromium keeps the frames</h2>

Here is the part of Chromium's media stack we need. For this investigation, I'm following regular file playback through `FFmpegDemuxer`.

<figure>
  <img src="../../../articles/chromium-frame-seek/media-stack-overview.png" alt="Overview of Chromium media architecture: web APIs, Blink, demuxers, pipeline, decoders, renderers, and platform libraries" loading="lazy" />
  <figcaption>The media stack overview. This article follows the regular file path through FFmpeg Demuxer.</figcaption>
</figure>

### From the video element to the pipeline

A change to `HTMLVideoElement.currentTime` goes through `HTMLMediaElement` in Blink and reaches `WebMediaPlayerImpl`, which connects the element to the media stack. `PipelineController` orders asynchronous operations such as playback and seeking. `PipelineImpl` manages their state transitions and coordinates the demuxer and renderer. When the seek finishes, the page gets `seeked`.

### From the file to decoded frames

`FFmpegDemuxer` separates the audio and video tracks and places compressed packets into per-stream queues. During playback it reads sequentially; an arbitrary jump can reposition it using `av_seek_frame`.

`VideoDecoderStream` feeds the video packets to a decoder chosen for the platform and format. The decoder retains the reference images (for example, for H.264 P- and B-frames). Results arrive asynchronously, sometimes in a different order from that of display. Resetting the decoder loses the reference state it has already prepared.

<figure>
  <img src="../../../articles/chromium-frame-seek/media-flow-slide.png" alt="Compressed packets moving through FFmpegDemuxer and VideoDecoderStream into the VideoRendererAlgorithm frame queue" loading="lazy" />
  <figcaption>Packet queues sit before the decoder; ready images are queued after it.</figcaption>
</figure>

### From a ready frame to the screen

`RendererImpl` manages media time and coordinates `AudioRendererImpl` and `VideoRendererImpl`. `VideoRendererAlgorithm` queues decoded frames with timestamps, decides which image to display and tracks skipped frames. The chosen image then reaches the compositor.

<figure>
  <img src="../../../articles/chromium-frame-seek/compositor-output.png" alt="Decoded image passing from VideoRendererAlgorithm through VideoRendererImpl to the compositor" loading="lazy" />
  <figcaption>After decoding, the video renderer selects a frame and passes it to the compositor.</figcaption>
</figure>

When a seek comes in, the demuxer might already have read past the target, an earlier decode might still be in flight, and the renderer might have the right image before the audio stream is ready. This is why a change to seeking has to account for all three places. MSE (`ChunkDemuxer`) and encrypted video (CDM) are other branches of the media stack with different requirements.

The class names above can be explored in [Chromium's media code](https://chromium.googlesource.com/chromium/src/+/HEAD/media/README.md) or using [DeepWiki](https://deepwiki.com/chromium/chromium).

<h2 id="standard-seek">Why does each step get slower?</h2>

Here's the normal path for a file seek, leaving out some intermediate calls.

<p class="code-label">The regular file seek path</p>

```text
HTMLVideoElement.currentTime
  → WebMediaPlayerImpl
  → PipelineImpl::RendererWrapper::Seek
  → AbortPendingReads
  → Renderer::Flush
  → Demuxer::Seek / FFmpeg av_seek_frame
  → read from a suitable keyframe
  → decode up to the target time
  → seeked
```

`Flush()` clears the renderer. `Demuxer::Seek()` repositions the stream. When FFmpeg's quicker option can't find a suitable point, the `AVSeekFrame` call moves back to a suitable keyframe and the decoder works forward to the target.

That is exactly what we want for a backward seek or a big jump, when the current state may be useless. But a jump of one frame is also taking this path. The decoder already had the reference images for the next frame, and the demuxer may even have read its packet. By clearing everything on each step, Chromium has to reconstruct the same part of the GOP over and over.

<figure>
  <img src="../../../articles/chromium-frame-seek/seek-timeline.png" alt="Latency of consecutive seeks rising and resetting in unpatched Chromium, compared with a nearly flat patched line" loading="lazy" />
  <figcaption>The gray line is Chromium 146 without the patch; the blue line is the patched build.</figcaption>
</figure>

The grey curve is the unmodified Chromium 146 build: the further it gets from an I-frame, the more work each seek does. After crossing the GOP boundary, the cost falls again. The nearly flat blue curve is from the patched build.

<h2 id="alternatives">Can we fix this from JavaScript?</h2>

Before changing Chromium, I looked at ways an application could get the next frame.

`HTMLMediaElement.seekToNextFrame()` sounds like the right API, but it is non-standard and deprecated. `fastSeek(time)` allows the browser to seek to a convenient nearby time, which is not sufficient when the requested image must be precise. An all-I video would help, but requires transcoding and takes more space.

With `ffmpeg.wasm` we could decode frames ourselves, paying to load FFmpeg and run it in the page. WebCodecs exposes `VideoDecoder`, `EncodedVideoChunk` and `VideoFrame`, but doesn't demux MP4 or WebM. In my WebCodecs example, I load the file into an `ArrayBuffer`, demux the video track, configure the decoder, feed it chunks and draw the result on a canvas.

<figure>
  <img src="../../../articles/chromium-frame-seek/webcodecs-pipeline.png" alt="WebCodecs example: container, demuxer, EncodedVideoChunk, VideoDecoder, and VideoFrame" loading="lazy" />
  <figcaption>WebCodecs decodes compressed chunks. The application still handles the container, frame order, and display.</figcaption>
</figure>

This worked for stepping through frames, but I also had to handle the decoder queue, close used `VideoFrame` objects, select images by timestamp and decide what to do with audio. [Mediabunny](https://mediabunny.dev/) helps with containers; we'd still be maintaining a separate pipeline from the one behind `currentTime`.

Native FFmpeg on the server is useful for batch exports and centralized processing with dedicated hardware and workers. For interactive stepping, each request costs server resources and introduces a network dependency. I wanted to retain the ordinary video element and its already loaded file.

<h2 id="other-engines">What about other engines?</h2>

WebKit sends `HTMLMediaElement::seek()` through to `AVPlayerItem` via `seek(to:toleranceBefore:toleranceAfter:)`, whose tolerances let the system media stack account for precision. That stack has a different internal contract from Chromium's.

<figure>
  <img src="../../../articles/chromium-frame-seek/firefox-seek.png" alt="Firefox frame-step seek latency rising within a GOP and dropping at the next keyframe" loading="lazy" />
  <figcaption>In this Firefox measurement, latency also rises within a GOP and resets near the next keyframe.</figcaption>
</figure>

Firefox showed a similar sawtooth on one of my videos. The shape alone doesn't tell us how Gecko is implemented. Neither Firefox nor Safari is part of the calculation of the patch's speedup.

<h2 id="fast-path">Keeping the decoder's state</h2>

Could we move to the next frame by leaving the demuxer and decoder where they are? For nearby forward seeks, it should be possible. For a distant jump, decoding all the intervening frames might cost more than seeking to a new keyframe.

<figure>
  <img src="../../../articles/chromium-frame-seek/nearby-frame.png" alt="Two frame-strip jumps: a nearby target can continue decoding, while a distant one takes the regular seek path" loading="lazy" />
  <figcaption>A short step reuses decoder state. A distant jump keeps the regular seek path.</figcaption>
</figure>

The question is where to make that decision. The demuxer doesn't know whether the renderer is ready, `WebMediaPlayerImpl` can't see the packet queue, and `DecoderStream` doesn't coordinate audio with video. I added a decision in `PipelineImpl::RendererWrapper::Seek()`, just before the usual flush and seek:

<p class="code-label">C++ · PipelineImpl::RendererWrapper::Seek()</p>

```cpp
const bool forward_seek = seek_timestamp >= renderer->GetMediaTime();
const bool demuxer_fast_forward =
    forward_seek && demuxer_->ShouldFastForward(seek_timestamp);
const bool renderer_fast_forward =
    forward_seek && demuxer_fast_forward &&
    renderer->SupportsFastForward(seek_timestamp);

if (forward_seek && demuxer_fast_forward && renderer_fast_forward) {
  renderer->FastForwardTo(
      seek_timestamp,
      base::BindOnce(&RendererWrapper::CompleteFastForwardSeek,
                     weak_factory_.GetWeakPtr(), seek_timestamp));
  return;
}

// The standard path follows.
```

<figure>
  <img src="../../../articles/chromium-frame-seek/seek-decision.png" alt="Decision diagram: forward direction, demuxer and renderer checks, then FastForward or a regular seek" loading="lazy" />
  <figcaption>If either component cannot continue from its current state, Chromium uses the regular seek path.</figcaption>
</figure>

When the target is ahead and both components agree, `FastForwardTo()` replaces `AbortPendingReads`, `Flush` and `Demuxer::Seek`. `CompleteFastForwardSeek` restores the pipeline state and signals completion. If a check fails, the existing branch handles the request. The default `Demuxer::ShouldFastForward()` returns `false`, so unsupported demuxers retain their behavior.

<h2 id="demuxer">How do we know the packets are nearby?</h2>

My initial check used buffered ranges. This tells us which intervals have been loaded, but says nothing about which packets still sit in the demuxer's queue: some of them might already be inside the decoder.

I added `DecoderBufferQueue::ContainsTimestamp()`, which compares the target with the timestamps of the first and last queued packets. It checks a range, not whether an exact packet exists at that time. `FFmpegDemuxer::ShouldFastForward()` uses video as the reference stream if it's available, and audio otherwise. If the timestamp is within the queued range, the demuxer allows reading to continue.

Otherwise it looks at the last read timestamp. The patch permits targets up to 5 seconds behind the read head or 2 seconds in front. The demuxer can read ahead of playback, so a forward seek from the user's perspective may still be behind that read head. The two distances are heuristics, and an unknown position fails the check. They need more testing on different media.

<h2 id="renderer">Moving audio and video together</h2>

Next, `RendererImpl::SupportsFastForward()` needs `STATE_PLAYING` and no renderer waiting for data. A paused element has a zero `playback_rate`, but its internal renderer can be initialized with data; the patch allows that case if a video renderer exists and enough data is buffered.

`RendererImpl` stops the media clock, sets the target time and calls `FastForwardTo()` in both renderers. It waits for their callbacks with a `BarrierClosure`.

<figure>
  <img src="../../../articles/chromium-frame-seek/fast-forward-sequence.png" alt="FastForwardTo calls across PipelineImpl, RendererImpl, audio and video renderers, DecoderStream, and VideoRendererAlgorithm" loading="lazy" />
  <figcaption>Both renderers finish their transition before the pipeline callback runs.</figcaption>
</figure>

`AudioRendererImpl` clears old audio buffers and moves `AudioClock` to the target. On the video side, `VideoRendererImpl` asks `VideoRendererAlgorithm` to discard old images. There's a subtlety here: a timestamp marks the beginning of a frame, and that image remains visible until the next one. A frame that starts just before the target may be precisely the one we want. The discard threshold therefore accounts for its duration.

`DecoderStream::FastForwardTo()` drops ready outputs below the threshold without calling `Reset()`. It remembers the threshold so that a late decoder result can be discarded too; `FrameReady` checks whether it still fits the new target. This keeps the decoder's reference frames. If the video queue has no usable image, the renderer waits for another result.

Finally, `VideoRendererAlgorithm` resets its render and drop counters because they refer to the old position. If the data is ready, `RendererImpl` sends `BUFFERING_HAVE_ENOUGH` again. `WebMediaPlayerImpl::DoSeek()` lowered the ready state when we started, and this branch doesn't necessarily go through the normal flush-and-refill cycle.

<h2 id="correctness">Did we actually get the right frame?</h2>

Landing one image off would make this a pretty poor optimization for a video editor. I added three tests:

- `PipelineImplTest.FastForwardSeek` checks that the new branch skips `Flush()` and `Demuxer::Seek()`.
- `RendererImplTest.SupportsFastForwardAudioVideoPausedBothHaveEnough` covers paused video with enough audio and video data.
- `RendererImplTest.SupportsFastForwardReturnsFalseWhenWaiting` checks the fallback when a renderer is waiting.

I also prepared synthetic H.264 and VP9 videos with the frame number encoded in pixel features. After each seek, the application read the canvas and compared the number in the image against the expected frame number. The saved set contains 32,736 check rows. Waiting for `seeked` alone wouldn't tell me which image was displayed.

<h2 id="benchmark">Measuring a seek</h2>

The [benchmark](https://github.com/yaroslavlky/chromium-frame-seek-optimization/tree/main/benchmark) is written in Vue 3 and TypeScript. It loads a file into a `blob:` URL, pauses the video, and steps through timestamps spaced by `1 / fps`. Each step measures the elapsed time between setting `currentTime` and the `seeked` event using `performance.now()`. Once the event arrives, the next step starts. It saves the results to CSV and a JSON snapshot.

That measures event latency, not the moment pixels appear on a physical screen. We can't interpret it as display refresh rate or raw codec throughput.

The main comparison used 60-second Big Buck Bunny clips at 480p and 720p, 30 fps, with normal and increased I-frame density. The tool supports a broader set of 30 videos, including 1080p, 2160p and 60 fps. I ran it on Ubuntu 25.10 with an AMD Ryzen AI 9 HX 370, 32 GB RAM and an NVIDIA RTX 5070.

To isolate the effect of the patch, I compared two Chromium 146 builds on that machine. The other browsers (Chrome, Brave, Firefox and Yandex Browser) have different engine versions and sometimes different sample counts, so their results are context rather than a controlled comparison.

<h2 id="results">From 6.8 ms to 0.3 ms</h2>

There are 7,204 seeks for each Chromium build in the [saved summary](https://github.com/yaroslavlky/chromium-frame-seek-optimization/blob/main/benchmark-results/summary.csv).

| Metric | Chromium 146 without patch | Chromium 146 with patch |
| --- | ---: | ---: |
| Median seek time | 6.8 ms | 0.3 ms |
| Mean seek time | 19.85 ms | 0.37 ms |
| 95th percentile | 69 ms | 1 ms |
| Calculated operation rate | 50/s | 2,734/s |

The median is 22.7 times lower. The mean before the patch is much higher than the median because some seeks were especially expensive; afterward the two are close.

<figure>
  <img src="../../../articles/chromium-frame-seek/comparison-browsers.png" alt="Calculated seeks per second for patched and unpatched Chromium 146 alongside other browsers" loading="lazy" />
  <figcaption>The chart places both Chromium 146 builds beside other browsers. The patch effect comes from comparing the two builds of the same version.</figcaption>
</figure>

The operation rate is the number of seeks divided by their total measured time. 2,734 seeks per second does not mean 2,734 images reached the monitor.

The result depends on the video's GOP. At 480p, the normal-GOP median went from 28.0 ms to 0.3 ms. With ten times as many I-frames, it went from 3.6 ms to about 0.3 ms. At 720p the corresponding pairs were 35.6 and 0.3 ms, and 4.8 and 0.3 ms. Denser keyframes already save work in the regular path, leaving less work for the patch to remove.

<h2 id="limits">What this patch does, and doesn't, cover</h2>

The speedup comes from reusing work that Chromium has already done: compressed packets, reference images and sometimes an entirely decoded frame. New images still need decoding, and we still pay for event dispatch, synchronization and display.

The numbers apply to these files, builds and the test machine. This is a proposed change to Chromium, not a claim about the performance of an installed Chrome release. The patch targets short forward seeks during regular `src` playback with `FFmpegDemuxer`. It doesn't optimize MSE or `ChunkDemuxer`, backward jumps or distant seeks; the regular path handles unsupported cases. The 5- and 2-second windows should be tested on a wider set of files. My frame checks covered H.264 and VP9. AV1, HEVC and other hardware decoder implementations need their own tests; I haven't profiled the hardware decode path separately.

The original issue is [Chromium issue 418456081](https://issues.chromium.org/issues/418456081). For the implementation and reproduction materials:

- [Chromium code review](https://chromium-review.googlesource.com/c/chromium/src/+/7859833)
- [Project repository: C++ patch, tests, benchmark and data](https://github.com/yaroslavlky/chromium-frame-seek-optimization)
- [Presentation (PDF)](../../../articles/chromium-frame-seek/presentation.pdf)

<h2 id="video">Talk recording</h2>

<div class="post-video"><iframe src="https://live.vkvideo.ru/app/embed/piterjs/42e6c144-f255-4568-a48f-1c44b40b2086" title="Talk on optimizing frame-by-frame seeking in Chromium" loading="lazy" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe></div>

[Watch from the start of my talk, 12:27](https://live.vkvideo.ru/piterjs/record/42e6c144-f255-4568-a48f-1c44b40b2086?tc=746.946704).
