#!/bin/bash
set -e
apt-get update -qq >/dev/null && apt-get install -y -qq git >/dev/null
install -m 755 /w/nvidia-smi /usr/bin/nvidia-smi
cd /root
git init -q --bare origin.git
git clone -q --branch evidence-live --single-branch https://github.com/teerawatmaew/cwn-id2-track-a.git evidence
git -C evidence remote set-url origin /root/origin.git
git -C evidence push -q origin HEAD:evidence-live
cp /w/recorder.py . && sha256sum recorder.py
mkdir -p hw/results/train && echo setup > hw/PHASE
export CONTAINER_ID=C.29000001
nohup python3 recorder.py --nonce anrv0jf5b9kf --examinee 2a --repo ~/evidence --watch ~/hw/results --phase-file ~/hw/PHASE > ~/recorder.log 2>&1 &
echo $! > ~/recorder.pid
sleep 5; head -1 ~/recorder.log
echo '{"note":"start"}' > ~/evidence/evidence/live/vast_instance_start.json
sleep 3; echo train > hw/PHASE
for i in 1 2 3; do echo "epoch,$i" >> hw/results/train/train-log.csv; sleep 22; done
echo eval > hw/PHASE; sleep 2; echo '{"id":"x"}' > hw/results/train/val_predictions.jsonl; sleep 12
echo failover > hw/PHASE; sleep 6; touch /tmp/gpu1_down; sleep 10
head -c 70000000 /dev/urandom > hw/results/big.bin
echo teardown > hw/PHASE; sleep 8
kill $(cat ~/recorder.pid); for i in $(seq 1 30); do grep -q "exit on signal" ~/recorder.log && break; sleep 1; done
echo "== recorder.log"; cat ~/recorder.log
cp ~/evidence/evidence/live/heartbeat.jsonl /w/heartbeat.jsonl
echo "== origin log"; git -C /root/origin.git log --oneline evidence-live | head -20
git -C /root/origin.git ls-tree -r --name-only evidence-live
