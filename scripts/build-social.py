"""Generate original social cards from already-published article pages; no third-party media."""
import json, re
from pathlib import Path
from datetime import datetime, timezone, timedelta
from html.parser import HTMLParser
from PIL import Image, ImageDraw, ImageFont

SITE = "https://ogirodabola.pages.dev"
MEDIA_SITE = "https://girodabola.github.io"
ROOT = Path("_site")
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
REGULAR = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

class Metadata(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_data = False
        self.json_text = ""
    def handle_starttag(self, tag, attrs):
        if tag == "script" and dict(attrs).get("type") == "application/ld+json":
            self.in_data = True
    def handle_endtag(self, tag):
        if tag == "script":
            self.in_data = False
    def handle_data(self, data):
        if self.in_data:
            self.json_text += data

def wrap(draw, value, font, width):
    lines, line = [], ""
    for word in value.split():
        candidate = (line + " " + word).strip()
        if draw.textlength(candidate, font=font) <= width:
            line = candidate
        else:
            if line:
                lines.append(line)
            line = ""
            for char in word:
                if draw.textlength(line + char, font=font) > width and line:
                    lines.append(line)
                    line = char
                else:
                    line += char
    if line:
        lines.append(line)
    return lines

def card(slug, headline, published):
    im = Image.new("RGB", (1080, 1350), "#0b1010")
    d = ImageDraw.Draw(im)
    lime = "#c6ff3d"
    d.rectangle((0, 0, 1080, 16), fill=lime)
    # Original geometric pitch motif, deliberately not a photograph or a team badge.
    d.rounded_rectangle((82, 196, 998, 585), 34, fill="#14231d", outline="#344639", width=3)
    d.rectangle((142, 250, 938, 530), outline="#395145", width=3)
    d.line((540, 250, 540, 530), fill="#395145", width=3)
    d.ellipse((442, 292, 638, 488), outline="#395145", width=3)
    d.ellipse((489, 339, 591, 441), fill=lime)
    d.regular_polygon((540, 390, 28), 5, rotation=18, fill="#17221c")
    d.text((80, 64), "O GIRO DA BOLA", font=ImageFont.truetype(FONT, 45), fill=lime)
    d.text((83, 140), "FUTEBOL  /  NOTÍCIAS", font=ImageFont.truetype(REGULAR, 29), fill="#b7c7b9")
    d.text((84, 628), "GIRO DE NOTÍCIAS", font=ImageFont.truetype(FONT, 30), fill=lime)
    for size in range(64, 30, -2):
        f = ImageFont.truetype(FONT, size)
        lines = wrap(d, headline, f, 910)
        if len(lines) * (size + 12) <= 445:
            break
    else:
        raise ValueError("headline too long")
    y = 690
    for line in lines:
        d.text((82, y), line, font=f, fill="#f1f4ed")
        y += size + 12
    d.line((80, 1165, 1000, 1165), fill="#43574a", width=2)
    d.text((82, 1190), "ARTE EDITORIAL • " + published.strftime("%d/%m/%Y"), font=ImageFont.truetype(REGULAR, 26), fill="#b7c7b9")
    d.text((82, 1250), "ogirodabola.pages.dev", font=ImageFont.truetype(FONT, 35), fill=lime)
    path = ROOT / "social" / (slug + ".jpg")
    im.save(path, "JPEG", quality=88, optimize=True)
    with Image.open(path) as check:
        assert check.size == (1080, 1350) and check.format == "JPEG"
    return MEDIA_SITE + "/social/" + slug + ".jpg"

def main():
    now = datetime.now(timezone.utc)
    slugs = json.loads((ROOT / "noticias/manifest.json").read_text())
    (ROOT / "social").mkdir(exist_ok=True)
    manifest = []
    for slug in slugs[:150]:
        if not isinstance(slug, str) or len(slug)>180 or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug):
            continue
        parser = Metadata()
        parser.feed((ROOT / "noticias" / slug / "index.html").read_text())
        article = json.loads(parser.json_text)
        if article.get("@type") != "NewsArticle":
            continue
        published = datetime.fromisoformat(article["datePublished"].replace("Z", "+00:00"))
        if not now - timedelta(days=3) <= published <= now:
            continue
        title = " ".join(article["headline"].split())
        summary = " ".join(article.get("description", "").split())
        if not title or not summary:
            continue
        link = SITE + "/noticias/" + slug + "/"
        image = card(slug, title, published)
        caption = title + "\n\n" + summary + "\n\nLeia no O Giro da Bola: " + link + "\n\nArte editorial própria. #OGiroDaBola #Futebol #NoticiasDeFutebol"
        manifest.append({"slug":slug,"image_url":image,"article_url":link,"caption":caption,"published_at":published.isoformat()})
    (ROOT / "social/manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2)+"\n")
    print("Artes editoriais JPEG geradas:", len(manifest))

if __name__ == "__main__":
    main()
