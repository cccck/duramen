# Recordings

`record.py` speaks the scripts in `src/content/<language>/scripts/` and writes `public/audio/<language>/<id>.mp3` and `src/data/audio.json`. It runs on your own computer with [ZONOS3-Mini](https://huggingface.co/Zyphra/ZONOS3-Mini), a free speech model under the Apache 2.0 licence. No account and no key are needed. GitHub does not run it: the finished recordings are part of the repository.

## Set up

Python 3.11, about 6 GB of disk space with the models, which download on first use.

```bash
cd tools/audio
python3.11 -m venv .venv
.venv/bin/pip install -r requirements.txt
```

## Record

```bash
.venv/bin/python record.py
```

records every script that is new or has changed. `record.py teak guide` does only those, `--lang cs` one language, `--force` repeats finished ones.

Each paragraph is spoken on its own and written down again by a second model, Whisper. If the words do not match the script, the paragraph is spoken again, up to five times, and the best take stays. `work/<language>-<id>.json` lists what was heard and how well each paragraph matched, so look there first if something sounds wrong. Commit these files together with the recordings: from them the script knows what is finished, and it writes `src/data/audio.json` from them alone.

## Change a voice

`voices.json` names the voice for each language. It can be one of the voices that come with the model, such as `Rodrigo`, `Rupert`, `Imogen` or `Savannah`, or a file in `voices/`.

To use a real narrator, record 30 to 60 seconds of clean speech in that language, with the person's permission, and turn it into a voice:

```bash
.venv/bin/python make_voice.py recording.wav my-narrator
```

Then write `my-narrator` into `voices.json` and run `record.py` again.

The Czech voice in `voices/` is synthetic. The model has no Czech voice of its own, so its clearest Czech takes were used as the sample.

## Correct a pronunciation

`pronounce.json` respells words the model stumbles over, for the ear only; the transcript on the page keeps the real spelling. Capital letters do not matter. A star covers endings: `"teak*": "týk*"` also changes `teaku` and `teakem`. Changing the file re-records just the scripts that contain the word.
