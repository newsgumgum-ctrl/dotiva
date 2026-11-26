#!/bin/bash
# DOTIVA — svi renderi redom (2 jezgra: jedan po jedan)
cd /home/claude/dotiva/render
R=/home/claude/dotiva/render/out
for p in jutro mir noc reset ciklus; do
  python3 scene.py turn --product $p --preset $p --angles=-40,40,9 --out $R/turn_$p --w 720 --h 900 --samples 24 >> /tmp/batch.log 2>&1
  echo "DONE turn_$p $(date +%T)" >> /tmp/batch_progress.log
done
python3 scene.py patch --product jutro --preset studio --angles=0,0,1 --out $R/patch --w 900 --h 900 --samples 28 >> /tmp/batch.log 2>&1; echo "DONE patch $(date +%T)" >> /tmp/batch_progress.log
python3 scene.py hero --angles=0,0,2 --out $R/hero --w 1200 --h 900 --samples 24 >> /tmp/batch.log 2>&1; echo "DONE hero $(date +%T)" >> /tmp/batch_progress.log
python3 scene.py outro --angles=0,0,1 --out $R/outro --w 1200 --h 900 --samples 24 >> /tmp/batch.log 2>&1; echo "DONE outro $(date +%T)" >> /tmp/batch_progress.log
python3 scene.py turn --product probni --preset studio --angles=-20,-20,1 --out $R/turn_probni --w 720 --h 900 --samples 24 >> /tmp/batch.log 2>&1; echo "DONE probni $(date +%T)" >> /tmp/batch_progress.log
echo ALLDONE >> /tmp/batch_progress.log
