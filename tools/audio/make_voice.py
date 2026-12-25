"""Turns a recording of 30 to 60 seconds into a voice for record.py:  python make_voice.py recording.wav my-narrator"""
import pathlib
import sys

import numpy as np
import soundfile
from safetensors.torch import save_file
from transformers import AutoProcessor

from record import HERE, MODEL, RATE


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    audio, rate = soundfile.read(sys.argv[1], dtype="float32", always_2d=True)
    audio = audio.mean(1)
    if rate != RATE:
        import librosa
        audio = librosa.resample(audio, orig_sr=rate, target_sr=RATE)
    if not 10 <= len(audio) / RATE <= 60:
        sys.exit(f"The recording has {len(audio) / RATE:.0f} seconds; 30 to 60 work best, 60 is the limit.")
    audio = audio / max(1e-6, float(np.sqrt(np.mean(audio**2)))) * 0.08
    codes = AutoProcessor.from_pretrained(MODEL)._process_audio([audio], sampling_rate=RATE)[0].cpu().contiguous()
    out = HERE / "voices" / f"{pathlib.Path(sys.argv[2]).name}.safetensors"
    out.parent.mkdir(exist_ok=True)
    save_file({"codes": codes}, str(out))
    print(f"Saved {out.relative_to(HERE)}. Write \"{out.stem}\" into voices.json to use it.")


if __name__ == "__main__":
    main()
