import json
import os
import subprocess
import sys
import wave


def load_piper():
    try:
        from piper_tts import PiperVoice, SynthesisConfig
    except ImportError:
        from piper import PiperVoice

        try:
            from piper import SynthesisConfig
        except ImportError:
            try:
                from piper.config import SynthesisConfig
            except ImportError:
                SynthesisConfig = None
    return PiperVoice, SynthesisConfig


def synthesize(config):
    PiperVoice, SynthesisConfig = load_piper()

    models = config["models"]
    loaded = {}
    work_dir = config["workDir"]
    os.makedirs(work_dir, exist_ok=True)
    results = []
    jobs = config["jobs"]
    total = len(jobs)
    default_voice = next(iter(models))

    for index, job in enumerate(jobs, start=1):
        text = job["text"]
        target = job["file"]
        voice_name = job.get("voice") or default_voice
        os.makedirs(os.path.dirname(target), exist_ok=True)
        wav_path = os.path.join(work_dir, f"{index:06d}.wav")
        scale = float(job.get("scale", config.get("scale", 1.0)))
        try:
            if voice_name not in models:
                raise ValueError(f"нет модели для голоса {voice_name}")
            if voice_name not in loaded:
                model_path = models[voice_name]
                loaded[voice_name] = PiperVoice.load(model_path, config_path=model_path + ".json")
            voice = loaded[voice_name]
            syn_config = SynthesisConfig(length_scale=scale) if SynthesisConfig else None
            with wave.open(wav_path, "wb") as handle:
                if syn_config is not None and hasattr(voice, "synthesize_wav"):
                    voice.synthesize_wav(text, handle, syn_config=syn_config)
                else:
                    voice.synthesize(text, handle, length_scale=scale)
            subprocess.run(
                [
                    "afconvert",
                    "-f",
                    "m4af",
                    "-d",
                    "aac",
                    "-b",
                    "64000",
                    "-q",
                    "127",
                    wav_path,
                    target,
                ],
                check=True,
                capture_output=True,
            )
            with wave.open(wav_path, "rb") as handle:
                duration = handle.getnframes() / handle.getframerate()
            results.append({"file": target, "duration": duration, "voice": voice_name})
        except Exception as error:
            print(f"ошибка {index} ({job.get('id')}): {error}", file=sys.stderr)
        finally:
            if os.path.exists(wav_path):
                os.remove(wav_path)
        if index % 25 == 0 or index == total:
            print(f"{index}/{total}", file=sys.stderr)

    with open(config["resultPath"], "w", encoding="utf-8") as handle:
        json.dump(results, handle)


def main():
    with open(sys.argv[1], encoding="utf-8") as handle:
        config = json.load(handle)
    synthesize(config)


if __name__ == "__main__":
    main()
