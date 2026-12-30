![Amrita, the teacher, embroidered. Next to her the sentence "Could you say that another way?" with "other" crossed out](docs/banner.webp)

# I built my mom a teacher that can't be sweet-talked.

**Gall Baat (ਗੱਲ ਬਾਤ, "a conversation"). A live voice tutor that takes Punjabi speakers to real English, judges them word by word, and builds the next lesson by itself.**

My mom wanted to learn English properly. Classes are expensive, and the apps have you matching words to cartoons when what you need is somebody to talk to. She had a real problem and I know how to build things.

So I built version one and gave it to her. Then a top voice model heard "other" where it had to be "another" and called it absolutely correct. That's how people stay stuck for years. Everybody is too polite to tell them, and AI voices are the biggest people pleasers of all.

I took the grading away from the AI. Now plain code holds every spoken word against the sentence, during the live call, and the AI only gets to explain what went wrong. In the last test a computer voice played the student through six whole live calls. It said 26 sentences wrong and got corrected on 24. It said 28 right and 27 went through. The three misses were the ear's fault: the speech-to-text wrote down something other than what was said.

She uses it on her phone. Her friends could be next.

These are from the running app. English on top, the same moments in Punjabi below. One button on the home screen switches between them.

| Today | Why it works | You said it wrong | In a live call |
|---|---|---|---|
| ![Home screen in English with the lesson of the day](docs/en-home.webp) | ![an plus other makes another, explained in English with burnt roti](docs/en-why.webp) | ![The word other crossed out, another in its place, explained in English](docs/en-wrong.webp) | ![Amrita correcting other to another during a live call in English](docs/en-talk.webp) |
| ![Home screen in Punjabi with the lesson of the day](docs/pa-home.webp) | ![an plus other makes another, explained in Punjabi with burnt roti](docs/pa-why.webp) | ![The word other crossed out, another in its place, explained in Punjabi](docs/pa-wrong.webp) | ![Amrita correcting other to another during a live call in Punjabi](docs/pa-talk.webp) |

## What it does

**It finds your level in four minutes.** Listen, speak, read. It stops early where it gets hard and picks the lesson you start with.

**It teaches from the root.** 36 lessons, each grown from one idea. *Another* starts with a burnt roti and the words *an* + *other*. You see why, you hear it, you say it, then you use it on your own life in a live call.

**It writes its own lessons.** When a call shows something you couldn't say, the server gets to work after you hang up. Text, five pictures, narration, a review by a second pass, done. The first one on the live server took about three minutes with nobody touching it. At most two a week per person, so it can't run off with the budget.

**It leads by voice.** Nobody should have to figure out an app before they can learn English. Amrita says it's your turn, a bell rings and the microphone opens by itself. When you're lost you just ask, in Punjabi, in the middle of an exercise. The app can tell a question from a wrong answer, answers out loud and makes the right button glow.

**You can start without reading English.** Every English word carries its sound in Gurmukhi underneath, and the help fades once you keep getting that word right. 1,749 words have one.

**It remembers.** What you said comes back after 1, 3, 7, 14, 30 and 60 days.

## Under the cloth

- **No framework and no runtime dependencies.** One Cloudflare Worker, one SQLite Durable Object, plain JavaScript in the browser.
- **Two voice vendors.** If the first one drops in the middle of a call, the second picks up the thread and knows what was said.
- **Two purses.** Voice is billed by the second and answers by the token, on the server, against a monthly limit and a daily share per person. Nobody can run a flood of requests past it, and when it can't count, it hangs up.
- **The phone holds no keys.** It's invite only, the server relays the call, and the phone can't slip its own instructions to the teacher.
- **Half-built lessons stay invisible.** The builder saves after every small step, survives a restart, and after four failures it leaves the whole idea alone for a week.
- **It hears late words.** A sentence that only seems to miss its end gets a second look before anybody is told they were wrong.
- **90 tests**, and the whole flow gets driven in a phone-sized browser with recorded speech.

The look comes from phulkari, the embroidery of Punjab. The app is one piece of cloth, your progress is a gold thread, and each finished lesson sews a flower.

| | |
|---|---|
| [`src/speech.mjs`](src/speech.mjs) | the judge that can't be charmed |
| [`src/house.mjs`](src/house.mjs) | the door, the calls and the money |
| [`src/builder.mjs`](src/builder.mjs) | the lessons that make themselves |
| [`src/course.mjs`](src/course.mjs) | what comes today, and when old sentences return |
| [`src/tutor.mjs`](src/tutor.mjs) | what the teacher is told |
| [`course/`](course/) | how the 36 lessons, 194 pictures and 536 voice clips were made |

## How it was made

I set the goal, the rules and the budget, put it in front of my mom, and sent version one back for being too polite. A crew of AI agents builds under my command, and it counts once the tests and I say so.

Known limits: the student in the strictness test was a computer voice, and speech-to-text sometimes mends a small word before my code sees it. The backup voice does that more, so in a call with that one the app never shows "right" by itself. The Punjabi has been proofread by a second AI model but not yet by a teacher.

## Run your own

You need Node 22, a Cloudflare account and an OpenAI key. A Gemini key is the backup.

```sh
npm test
npx wrangler secret put OPENAI_KEY      # also GEMINI_API_KEY, and ADMIN_KEY: 43 random characters you make up
npm run deploy
```

Put the address in `data/address` and the admin key in `data/admin-key` (that folder stays out of git), then let people in:

```sh
npm run people -- invite Asha           # a link for 7 days and two phones
npm run people -- list                  # also: reset Asha, remove Asha, copy
```

The code describes the student in general words. To describe yours, set `STUDENT` to a small JSON text with the keys from [`src/student.mjs`](src/student.mjs), as a Worker variable. It also sets the time zone for the daily limits. Keep it out of git.

The limits are in `wrangler.jsonc`: $90 at OpenAI and $20 at Google a month for everybody together.

**What it keeps:** notes, words, results, sound scores, the last wrong sentences, the level, sentence cards and the lessons it made for that person. The answers of a level check stay until the check is finished. No recordings and no transcripts of calls. Sound goes to OpenAI, or to Google when OpenAI is down or its share is used up.

## Author

Gurmann Basran. [github.com/gbasran](https://github.com/gbasran)

Code: MIT, see [`LICENSE`](LICENSE). The Noto fonts are under the [SIL Open Font License](web/fonts/OFL.txt). Pictures and voices were made with AI.
