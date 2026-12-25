"""Records the narrations in src/content/<language>/scripts/ with ZONOS3-Mini, a free speech model that runs on this computer.

    python record.py                     records what is new or has changed
    python record.py teak guide          only these
    python record.py --lang cs --force   all Czech ones again

Each paragraph is spoken on its own, transcribed by Whisper and compared with the script. A paragraph that was not
understood well enough is spoken again with another seed, and the best take is kept. See README.md in this folder.
"""
import argparse, hashlib, json, os, pathlib, re, sys, time, unicodedata

import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
SITE = HERE.parent.parent
WORK = HERE / "work"
LANGS = ("es", "en", "cs")
MODEL = "Zyphra/ZONOS3-Mini"
RATE = 44100
GOOD = 0.06          # share of words the transcript may differ in before a paragraph is spoken again
SEEDS = (11, 23, 37, 41, 59)


def config(name):
    return json.loads((HERE / name).read_text(encoding="utf-8"))


def paragraphs(text, limit=520):
    """Paragraphs of the script; a long one is split between sentences so the voice does not drift."""
    out = []
    for p in re.split(r"\n\s*\n", text.strip()):
        p = re.sub(r"\s+", " ", p).strip()
        if len(p) <= limit:
            out.append((p, True))
            continue
        parts, cur = [], ""
        for s in re.split(r"(?<=[.!?…])\s+(?=[\"“„«¿¡A-ZÁÉÍÓÚÑČĎĚŇŘŠŤŮÝŽ])", p):
            if cur and len(cur) + len(s) > limit * 0.75:
                parts.append(cur)
                cur = s
            else:
                cur = f"{cur} {s}".strip()
        parts.append(cur)
        out += [(x, i == len(parts) - 1) for i, x in enumerate(parts)]
    return out


def pattern(word):
    """"teak" matches that word only, "teak*" also teaku, teakem, teakový: the ending stays as it is written."""
    return re.compile(rf"(?<!\w){re.escape(word.rstrip('*'))}" + ("" if word.endswith("*") else r"(?!\w)"), re.IGNORECASE)


def spoken(text, lang, rules):
    """The text as the model should hear it: names it stumbles over are respelled, the page keeps the real spelling."""
    for word, sound in rules.get(lang, {}).items():
        sound = sound.rstrip("*")
        text = pattern(word).sub(lambda m: sound[0].upper() + sound[1:] if m[0][0].isupper() else sound, text)
    return re.sub(r"[„“”«»\"]", "", text).replace("…", ".").replace(" – ", ", ").replace(" — ", ", ").replace("—", ", ")


def plain(text):
    text = unicodedata.normalize("NFC", text.lower())
    return re.sub(r"\s+", " ", re.sub(r"[^\w\s]", " ", text)).strip()


SYMBOLS = {"es": {"%": "por ciento", "$": "dólares", "€": "euros"}, "en": {"%": "per cent", "$": "dollars", "€": "euros"}, "cs": {"%": "procent", "$": "dolarů", "€": "eur"}}


def readings(number, lang):
    """The ways a number may be read aloud: 1975 as a sum, and as a year."""
    from num2words import num2words
    n = int(number)
    out = [num2words(n, lang=lang)]
    if 1000 < n < 2100 and n % 1000 > 99:
        if lang == "en":
            out.append(num2words(n, lang="en", to="year"))
        if lang == "cs":
            out.append(f"{num2words(n // 100, lang='cs')} set {num2words(n % 100, lang='cs') if n % 100 else ''}")
    return [plain(x) for x in out]


def bare(words, lang):
    """Number words without case, gender and "and", so that "pěti stům" and "pět set" compare as equal."""
    out = []
    for w in re.sub(r"(?<=\w)(set|sta|stě)\b", r" \1", " ".join(words)).split() if lang == "cs" else words:
        if lang == "cs":
            w = {"set": "st", "jeden": "jedn"}.get(w) or re.sub(r"(ech|ého|ou|em|ům|mi|é|i|í|a|ě|o|u|y)$", "", w)
            w = {"devít": "devět", "desít": "deset", "osm": "osm", "os": "osm", "sed": "sedm"}.get(w, w)
        else:
            w = {"a": "one", "oh": "zero", "un": "uno", "una": "uno", "veintiún": "veintiuno", "ciento": "cien"}.get(w, w)
            w = re.sub(r"cientas$", "cientos", w)
        if w not in ("and", "", "y"):
            out.append(w)
    return out


def in_words(script, heard, lang):
    """Whisper writes 1975 where the script says it in words; put the words back, unless another number was heard."""
    import difflib
    heard = re.sub(r"(?<=\d)[.,\s\u00a0\u202f](?=\d{3}(?!\d))", "", heard)
    heard = re.sub(r"([$€])\s?(\d+)", r"\2 \1", heard)
    for sign, word in SYMBOLS[lang].items():
        heard = heard.replace(sign, f" {word} ")
    a, b = plain(script).split(), plain(heard).split()
    out = []
    for kind, i, j, k, m in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        for word in b[k:m]:
            if not word.isdigit() or len(word) > 9:
                out.append(word)
                continue
            options = readings(word, lang)
            here = options[0].split()
            for option in options:                       # look for the same number among the words the script has here
                want = bare(option.split(), lang)
                spans = [(x, y) for x in range(max(0, i - 1), j) for y in range(x + 1, min(len(a), j + 1) + 1) if bare(a[x:y], lang) == want]
                if spans:
                    x, y = max(spans, key=lambda t: t[1] - t[0])
                    here = a[max(x, i):min(y, j)] or a[x:y]
                    break
            out += here
    return " ".join(out)


def distance(script, heard, lang):
    """Word error rate, after joining words: "bogwood" against "bog wood" is not a mistake."""
    import jiwer
    a, b = plain(script), plain(in_words(script, heard, lang))
    if a.replace(" ", "") == b.replace(" ", ""):
        return 0.0
    letters = jiwer.cer(a.replace(" ", ""), b.replace(" ", ""))
    return min(jiwer.wer(a, b), letters * 2.5)


def trim(a, keep=0.04):
    """Cuts the silence at both ends."""
    n = int(RATE * 0.01)
    e = np.sqrt(np.mean(a[: len(a) // n * n].reshape(-1, n) ** 2, 1) + 1e-12)
    loud = np.flatnonzero(e > np.percentile(e, 95) * 0.02)
    if not len(loud):
        return a
    return a[max(0, int((loud[0] * 0.01 - keep) * RATE)) : int((loud[-1] * 0.01 + 0.01 + keep * 2) * RATE)]


def longest_gap(a):
    n = int(RATE * 0.02)
    e = np.sqrt(np.mean(a[: len(a) // n * n].reshape(-1, n) ** 2, 1) + 1e-12)
    quiet, run, best = e < np.percentile(e, 95) * 0.0126, 0, 0
    for q in quiet:
        run = run + 1 if q else 0
        best = max(best, run)
    return best * 0.02


class Speaker:
    def __init__(self, device, threads):
        import torch
        from transformers import AutoProcessor, Zonos3MiniForConditionalGeneration
        self.torch, self.device = torch, device
        if device == "cpu":
            torch.set_num_threads(threads)
        self.processor = AutoProcessor.from_pretrained(MODEL)
        self.model = Zonos3MiniForConditionalGeneration.from_pretrained(MODEL, dtype=torch.float32).to(device).eval()
        self.voices = {}

    def voice(self, name):
        if name not in self.voices:
            from safetensors.torch import load_file
            own = HERE / "voices" / f"{name}.safetensors"
            if not own.exists():
                from huggingface_hub import hf_hub_download
                own = hf_hub_download(MODEL, f"voices/{name}.safetensors")
            self.voices[name] = load_file(str(own))["codes"]
        return self.voices[name]

    def say(self, text, lang, voice, seed):
        talk = [{"role": "user", "content": [{"type": "audio"}, {"type": "text", "text": text}]}]
        kw = {"language": lang, "speaker_audio_codes": [self.voice(voice)], "condition_values": {"loudness": -20.0, "fmax": 20000.0}}
        x = self.processor.apply_chat_template(talk, tokenize=True, return_dict=True, processor_kwargs=kw).to(self.device)
        self.torch.manual_seed(seed)
        with self.torch.no_grad():
            o = self.model.generate(**x, return_dict_in_generate=True)
        a = self.processor.decode(o.audio_sequences, o.sequences)
        a = a[0] if isinstance(a, (list, tuple)) else a
        return np.asarray(a.detach().float().cpu()).reshape(-1)


class Listener:
    """Whisper large v3: on Apple silicon through MLX, which is fast, elsewhere through faster-whisper."""
    def __init__(self, device, threads):
        self.mlx = None
        if device == "mps":
            try:
                import mlx_whisper
                self.mlx = mlx_whisper
            except ImportError:
                pass
        if not self.mlx:
            from faster_whisper import WhisperModel
            self.model = WhisperModel("large-v3-turbo", device="cuda" if device == "cuda" else "cpu", compute_type="default" if device == "cuda" else "int8", cpu_threads=threads)

    def hear(self, audio, lang):
        import librosa
        x = librosa.resample(audio, orig_sr=RATE, target_sr=16000).astype(np.float32)
        if self.mlx:
            return self.mlx.transcribe(x, path_or_hf_repo="mlx-community/whisper-large-v3-mlx", language=lang, condition_on_previous_text=False, temperature=0.0)["text"].strip()
        parts, _ = self.model.transcribe(x, language=lang, beam_size=1, condition_on_previous_text=False)
        return " ".join(p.text.strip() for p in parts)


def master(a):
    """Evens the loudness to the level podcasts use and keeps peaks below clipping."""
    import pyloudnorm
    a = a * 10 ** ((-16.5 - pyloudnorm.Meter(RATE).integrated_loudness(a)) / 20)
    knee = 0.8
    over = np.abs(a) > knee
    a[over] = np.sign(a[over]) * (knee + (0.97 - knee) * np.tanh((np.abs(a[over]) - knee) / (0.97 - knee)))
    return a


def record(name, lang, speaker, listener, voices, rules):
    import soundfile
    script = (SITE / "src/content" / lang / "scripts" / f"{name}.txt").read_text(encoding="utf-8")
    pieces, report = [], []
    for k, (text, ends) in enumerate(paragraphs(script)):
        sound = spoken(text, lang, rules)
        best = None
        for seed in SEEDS:
            a = trim(speaker.say(sound, lang, voices[lang], seed))
            heard = listener.hear(a, lang)
            rate = len(text) / (len(a) / RATE)
            gap = longest_gap(a)
            score = min(distance(text, heard, lang), distance(sound, heard, lang)) + max(0, gap - 1.1) * 0.2 + (0.3 if not 8 < rate < 21 else 0)
            if best is None or score < best[0]:
                best = (score, a, heard, seed, rate, gap)
            if score <= GOOD:
                break
        score, a, heard, seed, rate, gap = best
        report.append({"part": k, "score": round(score, 3), "seed": seed, "pace": round(rate, 1), "gap": round(gap, 2), "text": text, "heard": heard})
        pieces += [a, np.zeros(int(RATE * (0.62 if ends else 0.34)), np.float32)]
    audio = master(np.concatenate([np.zeros(int(RATE * 0.12), np.float32), *pieces[:-1], np.zeros(int(RATE * 0.45), np.float32)]))
    out = SITE / "public/audio" / lang / f"{name}.mp3"
    out.parent.mkdir(parents=True, exist_ok=True)
    soundfile.write(out, audio, RATE, format="MP3", bitrate_mode="CONSTANT", compression_level=0.8)
    return len(audio) / RATE, report


def main():
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("ids", nargs="*", help="wood ids or 'guide'; all when left out")
    p.add_argument("--lang", choices=LANGS, action="append")
    p.add_argument("--force", action="store_true", help="record even if the script has not changed")
    p.add_argument("--device", default="mps" if sys.platform == "darwin" else "cpu", help="mps, cuda or cpu")
    p.add_argument("--threads", type=int, default=4)
    p.add_argument("--share", default="0/1", help="k/n: do only every n-th job, to run several copies side by side")
    a = p.parse_args()
    voices, rules = config("voices.json"), config("pronounce.json")
    WORK.mkdir(exist_ok=True)
    order = ["guide"] + [w["id"] for w in json.loads((SITE / "src/data/woods-index.json").read_text(encoding="utf-8"))]
    jobs = []
    for lang in a.lang or LANGS:
        for name in a.ids or order:
            text = (SITE / "src/content" / lang / "scripts" / f"{name}.txt").read_text(encoding="utf-8")
            used = {w: s for w, s in rules.get(lang, {}).items() if pattern(w).search(text)}
            key = hashlib.sha256(json.dumps([text, voices[lang], used], ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:16]
            note = WORK / f"{lang}-{name}.json"
            done = json.loads(note.read_text(encoding="utf-8")) if note.exists() else {}
            if a.force or done.get("key") != key or not (SITE / "public/audio" / lang / f"{name}.mp3").exists():
                jobs.append((name, lang, key, note))
    k, n = map(int, a.share.split("/"))
    jobs = jobs[k::n]
    print(f"{len(jobs)} to record", flush=True)
    if jobs:
        speaker, listener = Speaker(a.device, a.threads), Listener(a.device, a.threads)
        for i, (name, lang, key, note) in enumerate(jobs):
            t = time.time()
            seconds, report = record(name, lang, speaker, listener, voices, rules)
            note.write_text(json.dumps({"key": key, "seconds": round(seconds, 1), "parts": report}, ensure_ascii=False, indent=1), encoding="utf-8")
            worst = max(r["score"] for r in report)
            print(f"{i + 1}/{len(jobs)} {lang}/{name}: {seconds:.0f} s, worst paragraph {worst:.2f}, took {time.time() - t:.0f} s", flush=True)
    if n == 1:
        lengths()


def lengths():
    """Writes src/data/audio.json, the length of every recording, which the players show."""
    out = {}
    for note in sorted(WORK.glob("*.json")):
        lang, name = note.stem.split("-", 1)
        if lang in LANGS and (SITE / "public/audio" / lang / f"{name}.mp3").exists():
            out.setdefault(name, {})[lang] = round(json.loads(note.read_text(encoding="utf-8"))["seconds"])
    order = ["guide"] + [w["id"] for w in json.loads((SITE / "src/data/woods-index.json").read_text(encoding="utf-8"))]
    (SITE / "src/data/audio.json").write_text(json.dumps({k: {l: out[k][l] for l in LANGS if l in out[k]} for k in order if k in out}, indent=1) + "\n", encoding="utf-8")
    print(sum(len(v) for v in out.values()), "recordings listed in src/data/audio.json")


if __name__ == "__main__":
    main()
