# Third-party code

| project | licence | commit read | files taken | changed |
| --- | --- | --- | --- | --- |
| ghost-editor (github, kurbaitaev) | MIT | 68584c7 | scripts/lib/caption-templates.mjs: wrap() two-line balancing | yes: rewritten in TypeScript as src/cutting-room/text/ghost-editor/balanced-lines.ts, measured in base-size units |
| heygen-com/hyperframes | Apache-2.0 | e023664321483be50540828a5fe0ac72e32301c9 | packages/core/src/audioRhythm.ts, fft.ts, audioResample.ts, audioSteps.ts and the slicing loop of beats/beatDetection.ts | yes: comments removed, constants named, onset curves kept instead of band frames, times in milliseconds; in src/cutting-room/beats/hyperframes/ with licenses/license-hyperframes.txt |
| heygen-com/hyperframes | Apache-2.0 (`licenses/license-hyperframes.txt`) | e023664321483be50540828a5fe0ac72e32301c9 | `packages/core/src/audioFx.ts` (effect ranges and defaults), `audioFxPresets.ts` (the 22 presets), `audio/audioFxGraph.ts` (filter, saturation, delay, chorus and reverb builders, the reverb impulse), `audio/audioFxWorklets.ts` (compressor, limiter, gate, bitcrush and pitch-shift processors) | yes: comments, HTML and `data-*` serialisation, automation, preset blending, phaser, true-peak and one-pole filters removed, names and constants renamed, the processors loaded from our own file in `src/cutting-room/equaliser/hyperframes/` |
| cartcut (cartesiancs/cartcut) | MIT | 04a21fda7419309204867b0b1c57a4aa872c67e4 | apps/app/src/features/animation/easing.ts (easeAt and the cubic curve points) | yes: comments removed, renamed, named constants; in src/cutting-room/third-party/cartcut/easing.ts and src/cutting-room/model/keyframe-eases.ts |
| hyperframes (heygen-com/hyperframes) | Apache-2.0 | e023664321483be50540828a5fe0ac72e32301c9 | packages/shader-transitions/src/shaders/registry.ts, shaders/common.ts, webgl.ts | yes: comments removed, quotes, the WebGL glue returns null instead of throwing, named constants; in src/cutting-room/third-party/hyperframes/ |
| hyperframes (github, heygen-com) | Apache-2.0 | e023664 | packages/core/src/audioAnalysis.ts: loudness() (BS.1770 K-weighting, gated integrated loudness, sample peak) and silence(); packages/core/src/safeAreas.ts: Reels and Shorts clear bands, action-safe 90% | yes: rewritten in TypeScript without comments as src/cutting-room/plain/hyperframes/audio-measures.ts and safe-areas.ts; true peak, short-term loudness and the step generators left out; safe areas turned into edge shares |

# Dependencies used unmodified

| package | licence | how it is used |
| --- | --- | --- |
| mediabunny | MPL-2.0 | an npm dependency, unmodified; bundled unmodified into the export worker file |
| @jugaaadi/advance-scroll-input | MIT | an npm dependency, unmodified |
| react-colorful | MIT | an npm dependency, unmodified |
| @fontsource/allura, bebas-neue, cormorant-garamond, dancing-script, great-vibes, inter, kaushan-script, montserrat, pacifico, parisienne, playfair-display, sacramento | SIL OFL-1.1 | font files shipped unmodified as assets |
| @fontsource/satisfy | Apache-2.0 | font file shipped unmodified as an asset |
