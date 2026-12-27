#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
out="$root/public/audio"
tmp="$root/.tmp-samples"
mkdir -p "$out" "$tmp"
cleanup() { rm -rf "$tmp"; }
trap cleanup EXIT

fetch() {
  local name="$1" start="$2" title="$3" artist="$4" url="$5"
  local src="$tmp/$name.src"
  curl -fsSL --retry 2 --retry-delay 2 -A "Mozilla/5.0 NewfoundSampleFetch" -o "$src" "$url"
  ffmpeg -hide_banner -loglevel error -ss "$start" -i "$src" -t 34 \
    -af "afade=t=in:st=0:d=1.5,afade=t=out:st=32:d=2" \
    -ac 1 -ar 44100 -b:a 64k \
    -map_metadata -1 -metadata title="$title (sample clip)" -metadata artist="$artist" \
    -y "$out/$name.mp3"
  local dur
  dur="$(ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "$out/$name.mp3")"
  awk -v d="$dur" 'BEGIN { if (d < 30 || d > 45) exit 1 }' || { echo "bad duration for $name: $dur" >&2; exit 1; }
  echo "$name ${dur}s $(stat -c %s "$out/$name.mp3") bytes"
  rm -f "$src"
}

fetch imela 20 "Imela" "Ugo Mbaise" "https://files.freemusicarchive.org/storage-freemusicarchive-org/tracks/pWIKlamyLH5xMvJuTtVlPIH998HLIxPCOL9CkGfD.mp3"
fetch peace 15 "Peace" "Lordmoon" "https://files.freemusicarchive.org/storage-freemusicarchive-org/tracks/lLBRyOcQuwn7g2zkmeZaRuEfHLprIhpN7PUletCc.mp3"
fetch hre 6 "My City (HRE)" "Tadz" "https://files.freemusicarchive.org/storage-freemusicarchive-org/tracks/DSnkuvp7skYZiNlyouPPz4QP8vDn94geY9Kggr7P.mp3"
fetch hakupindwi 30 "Hakupindwi" "Lindi Marc ft Kross Marc" "https://archive.org/download/jamendo-252530/01-1751948-Lindi%20Marc-Hakupindwi%20%20-%20Lindi%20Marc%20ft%20Kross%20Marc.mp3"
fetch ongena-mali 25 "Ongena Mali" "Tiga Maine" "https://files.freemusicarchive.org/storage-freemusicarchive-org/tracks/hZh5nQkYFTLHtNQboU3y1PlAGpy3TNFrO9w6GOHp.mp3"
fetch shintja-lento 30 "shintja lento_Musicalsa" "Tino-Tex RSA" "https://archive.org/download/jamendo-450172/01-1874603-Tino-Tex%20RSA-shintja%20lento_Musicalsa.mp3"
fetch kigoma 10 "Kigoma (Lumba Afro Song)" "Kesipa" "https://archive.org/download/jamendo-234984/01-1371881-Kesipa-Kesipa%20-%20Kigoma%20_Lumba%20Afro%20Song_.mp3"
fetch ewurama 15 "Ewurama" "Efam" "https://archive.org/download/jamendo-248063/01-1440640-Efam-Cypher%20K%20X%20Emak%20BC%20-%20Ewurama.mp3"
fetch la-rafale 20 "LA RAFALE_Trop de tises-bê" "toli blast" "https://archive.org/download/jamendo-149152/01-1244856-toli%20blast-LA%20RAFALE_Trop%20de%20tises-b_ecirc_.mp3"
fetch kojupere 20 "kojupere" "Youssouf Karembe" "https://archive.org/download/jamendo-120585/02-1025702-Youssouf%20Karembe-kojupere.mp3"
fetch soobindoor 35 "Soobindoor" "Jali Musa Jawara, recorded by Thomas Ladonne" "https://archive.org/download/ThomasLadonne_Guinea_Traditional/Soobindoor_Guinea.mp3"
fetch bamoun 25 "Bamoun Cameroon" "Thomas Ladonne field recording" "https://archive.org/download/ThomasLadonne_Cameroon_Traditional/Bamoun_Cameroon.mp3"
