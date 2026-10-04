#!/bin/sh
# Copy everything Netlify needs into deploy/. Then drag the deploy/ FOLDER
# (not the files inside it) onto https://app.netlify.com/drop
set -e
cd "$(dirname "$0")"
mkdir -p deploy
cp index.html sw.js manifest.webmanifest _headers apple-touch-icon.png icon-192.png icon-512.png deploy/
ls -1 deploy/
