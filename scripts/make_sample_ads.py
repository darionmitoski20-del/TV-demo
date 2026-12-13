"""Five sample ads (invented local businesses) for the FITSCREEN demo, made with ffmpeg."""
import subprocess, sys

W, H, DUR = 1920, 1080, 8
FB = "/usr/share/fonts/opentype/inter/InterDisplay-Black.otf"
FS = "/usr/share/fonts/opentype/inter/Inter-SemiBold.otf"
FX = "/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf"

ADS = [
    dict(out="ad1.mp4", bg="0x0E0E10", panel="0x1B1B20", accent="0xFF6A00", ink="white", badge_ink="black",
         kind="SUPPLEMENTS & NUTRITION", name="PEAK FUEL", l1="Fuel every", l2="workout.",
         sub="Protein, pre-workout, vitamins", badge="15% OFF  -  CODE GYM15", foot="2 minutes from this gym"),
    dict(out="ad2.mp4", bg="0x0F3D2E", panel="0x14513D", accent="0xB6F36B", ink="white", badge_ink="0x0F3D2E",
         kind="SMOOTHIE BAR", name="GREEN LANE", l1="Recover with", l2="real fruit.",
         sub="Post-workout smoothies made fresh", badge="ANY SMOOTHIE  $5.99", foot="Show your gym card at the counter"),
    dict(out="ad3.mp4", bg="0xF4F7FA", panel="0xE2EAF1", accent="0x0F8A8A", ink="0x0B1B2B", badge_ink="white",
         kind="PHYSICAL THERAPY", name="MOTION PT", l1="Train hard.", l2="Heal smart.",
         sub="Back, knee and shoulder pain", badge="FREE INJURY SCREENING", foot="Book online or at the front desk"),
    dict(out="ad4.mp4", bg="0x111111", panel="0x1E1A12", accent="0xD9A441", ink="white", badge_ink="0x111111",
         kind="BARBERSHOP", name="SHARP LINE", l1="Look as good", l2="as you lift.",
         sub="Fades, beard trims, hot towel shave", badge="$5 OFF FOR MEMBERS", foot="Walk-ins welcome until 8 PM"),
    dict(out="ad5.mp4", bg="0x0A1F44", panel="0x10306A", accent="0x3FA9FF", ink="white", badge_ink="0x0A1F44",
         kind="AUTO DETAILING", name="GLOSS GARAGE", l1="Your car,", l2="like new.",
         sub="Interior + exterior, ceramic coating", badge="FULL DETAIL FROM $129", foot="We come to the gym parking lot"),
]

def esc(s):
    return s.replace("\\", "\\\\").replace(":", "\\:").replace("'", "’")

def ease(d, dur=0.55):
    # 0..1 progress with ease-out, starting at time d
    p = f"clip((t-{d})/{dur},0,1)"
    return f"(1-pow(1-{p},3))"

def text(font, txt, size, color, x, y, d, slide=80):
    e = ease(d)
    return (f"drawtext=fontfile='{font}':text='{esc(txt)}':fontsize={size}:fontcolor={color}:expansion=none"
            f":x='{x}-{slide}*(1-{e})':y='{y}':alpha='{e}'")

def build(a):
    f = []
    # right-side panel slides in
    f.append(f"drawbox=x={W}-900:y=0:w=900:h={H}:color={a['panel']}:t=fill")
    # accent stripe
    f.append(f"drawbox=x=120:y=150:w=220:h=10:color={a['accent']}:t=fill:enable='gte(t,0.15)'")
    f.append(text(FS, a["kind"], 34, a["accent"], 120, 186, 0.2, 40))
    f.append(text(FB, a["name"], 64, a["ink"], 120, 236, 0.35, 40))
    f.append(text(FB, a["l1"], 128, a["ink"], 114, 410, 0.6))
    f.append(text(FB, a["l2"], 128, a["accent"], 114, 550, 0.8))
    f.append(text(FS, a["sub"], 46, a["ink"], 120, 760, 1.1, 50))
    # offer badge
    e = ease(1.6, 0.45)
    f.append(f"drawbox=x=1080:y=440:w=760:h=170:color={a['accent']}:t=fill:enable='gte(t,1.6)'")
    f.append(f"drawtext=fontfile='{FX}':text='{esc(a['badge'])}':fontsize=54:fontcolor={a['badge_ink']}:expansion=none"
             f":x=1080+(760-text_w)/2:y=440+(170-text_h)/2:alpha='{ease(1.9,0.4)}'")
    f.append(text(FS, a["foot"], 40, a["ink"], 1080, 660, 2.3, 40))
    f.append(f"drawtext=fontfile='{FS}':text='SAMPLE AD':fontsize=26:fontcolor={a['ink']}@0.45:x={W}-text_w-48:y={H}-text_h-40")
    f.append(f"fade=t=out:st={DUR-0.4}:d=0.4")
    vf = ",".join(f)
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", f"color=c={a['bg']}:s={W}x{H}:r=30:d={DUR}",
           "-vf", vf, "-c:v", "libx264", "-preset", "veryfast", "-crf", "26", "-pix_fmt", "yuv420p",
           "-movflags", "+faststart", "-an", a["out"]]
    subprocess.run(cmd, check=True)

only = sys.argv[1:]
for a in ADS:
    if not only or a["out"] in only:
        build(a)
        print("made", a["out"])
