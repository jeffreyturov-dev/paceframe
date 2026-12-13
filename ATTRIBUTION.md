# Attribution

## Pexels prerecorded camera demonstration

`test-assets/pexels-presenter-65s.mp4` is a transformed/extended demonstration input derived from:

- **Title:** “Man Talking to Camera”
- **Creator:** MART PRODUCTION
- **Source:** https://www.pexels.com/video/man-talking-to-camera-7262665/
- **License:** Pexels Content License — https://www.pexels.com/license/
- **Original metadata:** published March 26, 2021; vertical camera footage, 25 fps, approximately 36 seconds.

The source was resized to 1080×1920 and extended/retimed into a 65.08-second H.264 test input so the SDK has enough time to initialize and emit measurements. It is prerecorded stock footage, not the operator, not a challenge participant, and not a live camera stream. It is included solely as an app demo/test fixture, not redistributed as stock media. No endorsement by the person or creator is implied. The Pexels license permits free use and modification, including in apps; attribution is provided voluntarily.

## UCLA synthetic rPPG avatar demonstration (optional alternate input)

`test-assets/ucla-avatar-1.mp4` is a transformed research excerpt derived from:

- Research page: http://visual.ee.ucla.edu/rppg_avatars.htm/
- Original demonstration: http://visual.ee.ucla.edu/assets/images/publications/avatars_video_demo.gif
- Referenced work: Wang et al., UCLA Vision Lab, rPPG avatar / synthetic-video research.

The first 144×173 cell was cropped, upscaled to 576×692, retimed to 30 fps, and H.264 encoded for a 51.2-second SDK input test. The figure is synthetic, not a human participant. The research page does not state a separate open-media license; no ownership is claimed. This optional file is not the default demo input and can be removed without affecting PaceFrame.

## Presage SmartSpectra

PaceFrame uses the unmodified `@smartspectra/node-sdk` 3.4.0 package. Presage's SDK, models and services retain their own terms. No API key is included. SmartSpectra telemetry is explicitly disabled in application configuration.

## Original project notice

PaceFrame is a new Round Two project: an adaptive RSVP reader with new pacing logic, interface, tests and documentation. It does not reuse the November Aura Garden submission. Only general SDK transport/setup boilerplate and separately attributed test media are shared.
