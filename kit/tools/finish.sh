#!/bin/bash
# bash finish.sh "Title"  -> out/<Title>.mp4 (captions burned in if subs.ass exists) + out/qa_sheet.jpg
set -e; TITLE="$1"; mkdir -p out
I=$(ffmpeg -hide_banner -nostats -i mix.wav -af ebur128 -f null - 2>&1 | grep -E "^\s+I:" | tail -1 | awk '{print $2}')
G=$(python3 -c "print(round(-14 - ($I), 2))"); echo "loudness $I LUFS -> gain $G dB"
ffmpeg -y -v error -i mix.wav -af "volume=${G}dB,alimiter=limit=0.891:level=false:attack=2:release=60" -ar 48000 out/final.wav
VF="null"; [ -f subs.ass ] && VF="ass=subs.ass"
ffmpeg -y -v error -framerate 30 -i frames/f%04d.jpg -i out/final.wav -map 0:v -map 1:a -vf "$VF" -c:v libx264 -preset veryfast -crf 17 -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart -metadata title="$TITLE" "out/$TITLE.mp4"
echo "--- QA"; ffprobe -v error -show_entries format=duration:stream=width,height -of csv=p=0 "out/$TITLE.mp4"
ffmpeg -hide_banner -nostats -i "out/$TITLE.mp4" -vf "freezedetect=n=0.001:d=0.4,blackdetect=d=0.1" -af ebur128 -f null - 2>&1 | grep -E "freeze_start|black_start|^\s+I:" || true
ffmpeg -y -v error -i "out/$TITLE.mp4" -vf "fps=1,scale=216:384,tile=8x4" -frames:v 1 out/qa_sheet.jpg
