#!/bin/sh
# Starts nginx and reloads it when certbot has renewed a certificate (checked hourly). A reload is graceful: open
# connections finish on the old workers. Only on a change, so sockets aren't cut for nothing.
set -eu

stamp() { stat -L -c %Y /etc/letsencrypt/live/*/fullchain.pem 2>/dev/null | sort | tail -n 1; }

(
    last=$(stamp)
    while :; do
        sleep 3600
        now=$(stamp)
        if [ "$now" != "$last" ]; then
            nginx -s reload && last=$now
        fi
    done
) &

exec nginx -g 'daemon off;'
