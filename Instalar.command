#!/bin/bash
set -euo pipefail
cd -P -- "$(dirname -- "$0")"
exec /bin/bash ./instalar.sh "$@"
