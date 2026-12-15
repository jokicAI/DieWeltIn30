# ElevenLabs TTS with character timestamps.  python3 tts.py script.txt [--out .]
# Needs env ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID (and api.elevenlabs.io allowed in the network settings).
import os, sys, json, base64, urllib.request, urllib.error
script = open(sys.argv[1], encoding='utf-8').read().strip()
out = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else '.'
key, voice = os.environ.get('ELEVENLABS_API_KEY'), os.environ.get('ELEVENLABS_VOICE_ID')
if not voice: sys.exit('TTS_SETUP_MISSING: set ELEVENLABS_VOICE_ID')
# without ELEVENLABS_API_KEY the request goes out without the header: a "Network secret" for api.elevenlabs.io adds it
body = json.dumps({"text": script, "model_id": os.environ.get('ELEVENLABS_MODEL', 'eleven_multilingual_v2'),
    "voice_settings": {"stability": 0.5, "similarity_boost": 0.8, "style": 0.25, "use_speaker_boost": True, "speed": float(os.environ.get('ELEVENLABS_SPEED', '1.08'))}}).encode()
req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{voice}/with-timestamps?output_format=mp3_44100_128", data=body,
    headers={"Content-Type": "application/json", **({"xi-api-key": key} if key else {})})
try: r = json.load(urllib.request.urlopen(req, timeout=120))
except urllib.error.HTTPError as e: sys.exit(f'TTS_HTTP_{e.code}: {e.read()[:300]!r}' + (' (401: key missing/invalid - set ELEVENLABS_API_KEY or a Network secret)' if e.code == 401 else ''))
except Exception as e: sys.exit(f'TTS_UNREACHABLE: {e} (is api.elevenlabs.io allowed?)')
open(os.path.join(out, 'voice.mp3'), 'wb').write(base64.b64decode(r['audio_base64']))
json.dump(r.get('alignment') or r.get('normalized_alignment'), open(os.path.join(out, 'alignment.json'), 'w'))
print('voice.mp3 + alignment.json written')
