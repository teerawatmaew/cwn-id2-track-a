#!/bin/sh
# fake nvidia-smi for the recorder dry run: 2 GPUs; GPU1 memory drops after /tmp/gpu1_down exists
m1=20000; [ -f /tmp/gpu1_down ] && m1=500
echo "0, GPU-fake-0000, NVIDIA GeForce RTX 5090, 87, 21000, 32607, 410.5, 66"
echo "1, GPU-fake-1111, NVIDIA GeForce RTX 5090, 85, $m1, 32607, 405.1, 64"
