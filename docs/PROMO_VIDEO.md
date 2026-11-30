# Promo video

A 33-second video for the Chrome Web Store listing's **Promo video** field and YouTube. It's made the
same way as MeetRinger's (`~/dev/meetringer.com/docs/PROMO_VIDEO.md`): everything on screen is drawn
in code, the sound effects are synthesized, the voice is generated locally in VoiceStudio, and the
music comes from the YouTube Audio Library.

Nothing on screen is a recording. The posts and usernames are invented, and the video uses no
Reddit logo, mascot or interface. Its last frame says skolto isn't affiliated with Reddit.

| File | What it does |
|---|---|
| `marketing/promo_video/video.html`, `video.js`, `video.css` | The picture. `window.seek(ms)` draws any moment |
| `timeline.js` | The scenes and the format: 1920×1080, 30 fps, 33 s |
| `beats.js` | When things happen in each scene. The picture and the sound effects both use it |
| `scout.js` | The swarm scene's settings. The sound replays the swarm to chime when a question is found |
| `soundtrack.js` | The voiceover script and the sound effect cues |
| `mix.js` | The ffmpeg audio graph: sound effects, voice lines, music |
| `voice.mjs` | Generates the voice lines in VoiceStudio |
| `render.mjs` | Renders the picture, then mixes the sound onto it |

## Render

Needs Google Chrome and ffmpeg.

```sh
node marketing/promo_video/voice.mjs                                  # once, with VoiceStudio open
pnpm video --music "Silent Partner - Do Do Do.mp3" --music-start 10   # about 2.5 minutes
node marketing/promo_video/render.mjs --audio-only --music … --music-start 10   # re-mix the sound only
node marketing/promo_video/render.mjs --audio-only --no-voice --music …       # music and effects only
node marketing/promo_video/render.mjs --stills 2000,9000              # single frames, to check a change
```

The output is `marketing/promo_video/skolto-promo.mp4`. The render checks the picture's size, frame
rate and frame count, and refuses a voice line that runs past the end of its scene.

The video, the stills, the voice takes and the music stay out of git.

## Vertical version

`--vertical` renders `skolto-promo-vertical.mp4`, 1080×1920, for YouTube Shorts, Instagram Reels and
TikTok. The story, timing, voice, music and sounds are the same; only the layout changes (the
`.vertical` rules in `video.css`, `LAYOUT` in `video.js`, and the swarm's grid in `scout.js`).

```sh
node marketing/promo_video/render.mjs --vertical --music "Silent Partner - Do Do Do.mp3" --music-start 10
```

Preview it at `video.html?vertical`. Everything that must stay readable sits between y 250 and 1460
and left of x 1020, clear of the apps' top bar, the caption and username area at the bottom, and the
like and share buttons on the right. The render checks this at three moments in every scene and
stops if anything crosses the line. The scrolling feed, the buried pile and the swarm's cursors may
cross it on purpose.

The swarm's grid is 3 by 6 in the vertical version, so it finds questions at different moments; the
chimes follow the vertical swarm.

**YouTube Shorts:** upload in YouTube Studio; a vertical video of 3 minutes or less becomes a Short.
Use the main video's settings, with this title, and set the main video as the Short's related video:

> Find the Reddit questions nobody has answered yet 🔭 #shorts

**Instagram Reels and TikTok** caption:

> Someone just asked a question you could answer. skolto finds the unanswered questions in the
> subreddits you follow, so you can be the first reply. Free Chrome extension, link in bio.
>
> #reddit #chromeextension #productivity #communitybuilding

Phones can't add a Chrome extension, so the posts point people to skolto.app to open on a computer.
Add skolto.app to the profile's link. Choose the swarm frame, about 12 seconds in, as the cover.

**X:** attach the video file rather than linking the Short. A native video plays in the timeline.

## Storyboard

| Time | Scene | Voiceover | Sound |
|---|---|---|---|
| 0–4.5 s | "Someone just asked **a question** you could answer.", word by word, over a scrolling feed | Someone just asked a question you could answer. | A thud as each line lands |
| 4.5–8.5 s | Newer posts land on the question until it's pushed off screen | But by the time you find it, it's buried. | A thud for each post |
| 8.5–14.5 s | The cursor swarm reads posts and lights up the unanswered ones | skolto finds the unanswered questions in the subreddits you follow. | A chime for each question found |
| 14.5–19.5 s | The poster's reply, AutoModerator and a deleted comment are struck out: 3 comments, 0 real replies | Replies from the poster, AutoModerator, or deleted accounts don't count. | A pop for each comment, a buzz for each strike, a chime for the verdict |
| 19.5–25 s | The toolbar badge counts to 3, a click opens the real popup with sample data | It scans every 30 minutes, so your list is ready when you are. | Pops, a click, a whoosh |
| 25–29 s | A reply is typed and posted as the first reply; its votes climb to 31 | Answer first, and watch the votes come in. | Key ticks, a click, vote ticks |
| 29–33 s | End card: logo, "Skolto", "grep for unanswered Reddit questions", "Be the first reply.", Chrome Web Store · skolto.app | skolto. Be the first reply. | A thud, a chime |

A whoosh plays at each scene change. To retime a scene, change `timeline.js`; to retime what happens
inside it, change `beats.js`. The captions, the animation and the sounds follow.

## Voiceover

The voice is synthetic, generated locally in the VoiceStudio app. No real person's voice was
recorded or cloned. It reuses MeetRinger's **MeetRinger Male** voice profile, so Datolab's videos
share one voice. That profile was designed with VoxCPM2 from a written description, and the lines
are spoken by CSM 1B cloned from it. Both models are under the Apache 2.0 license, which allows
commercial use.

`voice.mjs` follows MeetRinger's recipe: for each line it tries seeds until Whisper's transcript
matches the script word for word, then trims the take to its speech, fades it, normalizes it to
−16 LUFS and saves `marketing/promo_video/voice/l1.wav` to `l7.wav`. It also skips a take that
won't fit its scene. To redo one line: `node marketing/promo_video/voice.mjs 3`.

The model reads `spoken` where `soundtrack.js` gives it. Write the name as "Skol-toe" mid-sentence:
as "Skolto" the model said "Polo", "Scalto" or "Sculpto". At the start of the last line, "Skolto"
works. Write "thirty" instead of "30". The transcript check treats "AutoModerator" and
"auto-moderator", and the spellings of the name, as the same word.

The voice speaks about 2.3 words a second. A line of more than about 12 words won't fit a scene.
Don't end a line on an "s": the model stops before a final "s" fully sounds, so "questions" at the
end of a line came out as "question".

## Music

The current track is **"Do Do Do" by Silent Partner**, from YouTube Studio → **Audio Library**. It
starts 10 seconds into the track (`--music-start 10`): the video opens on the groove instead of the
track's quiet intro, and the track's lift, 39 seconds in, lands on the end card at 29 seconds.

To change it, pick another Audio Library track and pass it with `--music`. The mix turns it down
15 dB, lowers it further under each voice line, fades it in over 1 second and out over the last 2.5. Keep the file out of the repository: its licence covers
using it in videos, not redistributing it. If the Audio Library says the track needs attribution,
add its credit line to the YouTube description.

## Keeping it true

The video makes the same claims as the listing and the privacy policy. Tests in
`apps/extension/test/promo-video.contract.test.js` check that:

- the scan interval it states, on screen and spoken, is the extension's default;
- the swarm judges posts with the extension's own filters (it uses `apps/web/src/swarm/model.js`);
- the not-affiliated notice is there and no Reddit logo is used;
- every voice line fits its scene, and the sound effects sit on the picture's beats.

"Free on the Chrome Web Store" is on the end card, so publish the video only once the listing is
approved.

## Publish

Upload `skolto-promo.mp4` to the Datolab YouTube channel, then paste its link in the Chrome Web Store
dashboard → Store listing → **Promo video**.

**Title:** Skolto: Find Unanswered Reddit Questions and Be the First Reply

**Description:**

> skolto watches the subreddits you choose and finds the questions from the last 24 hours that nobody
> has answered yet, so you can be the first reply.
>
> 🎯 Watchlists of subreddits, each with its own filters
> 🧹 Replies from the poster, AutoModerator and deleted accounts don't count
> ⏰ Scans in the background every 30 minutes
> 🔒 Nothing leaves your browser: no account, no server, no tracking
>
> Free and open source. Add to Chrome: https://chromewebstore.google.com/detail/lhbhocbonbjdeodkggjginibbdjlpjih
> Website: https://skolto.app
>
> skolto is an independent project and is not affiliated with or endorsed by Reddit, Inc.
>
> #skolto #Reddit #ChromeExtension #Productivity

**Thumbnail:** the swarm at 12 s (`node marketing/promo_video/render.mjs --stills 12000`), scaled to
1280×720.

**Tags:** skolto, reddit unanswered questions, reddit monitor, subreddit monitor, reddit keyword
alert, chrome extension, community engagement, productivity

| Setting | Value | Why |
|---|---|---|
| Visibility | Public | Store listing and search |
| Audience | No, it's not made for kids | |
| Altered or synthetic content | No | An animated product demo with a synthetic narrator, not a realistic person or event |
| Paid promotion | No | It's our own product |
| Category | Science & Technology | |
| Allow embedding | **Yes** | The Chrome Web Store embeds the video |
| End screen | A Subscribe element, away from the end card's text | |
| Chapters | None | Under 10 seconds per scene, YouTube's minimum |
