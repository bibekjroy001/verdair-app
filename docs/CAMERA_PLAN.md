# Camera feature plan

Status: planned, not built.

## Goal

A tiny camera button on the right edge of the plant frame. Tap it, point the phone at the street or sky, and the plant looks, talks, and compares what it sees with the live data.

## Why it matters

Open-Meteo is a weather model. During testing it showed no fog for Azamgarh, Agartala and Bilaspur, and about 80 m for Koraput where the IMD reported 20 m. A person with a camera is a ground-truth check on the model, and the app can share that check with neighbours.

## What the Live API allows (Google's current guide)

- Live API is in preview.
- Video is sent as images, at most 1 frame per second.
- Audio plus video sessions last 2 minutes by default; session management can extend them.
- The browser should connect to Google directly with a short-lived (ephemeral) token, because Vercel serverless functions cannot hold a long connection.
- The live model can call tools, so it can fetch our conditions while it watches.

## Features

| Feature | Behaviour | Safeguard |
|---|---|---|
| Fog check | Estimates how far you can see and names the IMD class (very dense under 50 m, dense under 200 m, moderate under 500 m, shallow under 1 km); compares with Open-Meteo visibility | A class and an estimate, never a measured number |
| Model vs reality | If the camera sees fog but the data says clear, it says so and offers a fog report | Report is filed only after the person confirms |
| Smoke and burning spotter | Notices a smoke plume or burning waste and offers a community report | Never files on its own |
| Haze and sky check | Says whether the sky looks hazy and whether that fits the AQI | Descriptive only, never turns a photo into an AQI |
| Indoor hack coach | Looks at a kitchen or window and suggests items from the vetted indoor-hacks list | No invented techniques |
| Weather narrator | Describes clouds, rain or glare and ties it to the live data | |

## Build stages

**Stage 1: the shutter click (about one day)**

1. Camera button on the right edge of the plant frame; tap, allow the camera, see a small preview.
2. The shutter takes one photo, shrunk to about 640 px.
3. New `/api/look` route (BotID, rate limits, image size cap) sends it to a Gemini vision model with the live facts for the place.
4. The plant answers aloud through the existing voice path. Photos are not stored.
5. New "fog" community report category with a visibility class.

**Stage 2: live conversation (about two days)**

1. "Go live" asks `/api/live/token` for a one-use token (BotID, per-IP and daily limits).
2. The browser connects straight to the Live API, sending voice and one frame per second at low media resolution.
3. Tools exposed to the model: get conditions, get fog outlook, file a report (only after a spoken or tapped yes).
4. A visible countdown for the 2-minute session, with a clean restart.

## Privacy and risks

- Frames leave the device and go to Google's API. On the free tier Google's terms may use content to improve its products. Show a clear notice before the camera starts, with a stop button, no recording and nothing saved on our side. A paid key avoids the free-tier terms.
- The Live API is a preview and may change. Stage 1 does not depend on it.
- A photo cannot prove fog or smoke. Everything the model says is labelled an estimate.
- Camera and microphone need HTTPS (already true). Mobile Safari is the most likely source of trouble.

## Test plan

- Stage 1: run real fog, haze and smoke photos through `/api/look` and check the answers against live data for several cities.
- Fog comparison: Koraput after about 2 AM India time, when the model forecasts dense fog.
- Stage 2: a scripted session with a person and a real camera, including the 2-minute restart.

## Decisions needed

1. Stage 1 only first (recommended), or both stages together.
2. Whether the free-tier data terms are acceptable for the demo; this sets the wording of the camera notice.
