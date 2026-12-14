#!/bin/sh
# Server stats for run.mjs --stats (run on the target): each container's CPU and memory, free RAM, the API's restarts
# and whether it ran out of memory, the load average. run.mjs reads these lines by their shape.
docker stats --no-stream --format '{{.Name}} {{.CPUPerc}} {{.MemUsage}}'
free -m
echo "RESTARTS $(docker inspect -f '{{.RestartCount}} {{.State.OOMKilled}}' tamiltaxi-api-1)"
echo "LOAD $(cut -d' ' -f1 /proc/loadavg)"
