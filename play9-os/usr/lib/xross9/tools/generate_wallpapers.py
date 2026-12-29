#!/usr/bin/env python3
import argparse
import math
import os
import random
import re
import sys

from PIL import Image, ImageDraw, ImageFilter

DEFAULT_WIDTH = 960
DEFAULT_HEIGHT = 540
DEFAULT_FRAMES = 24
DEFAULT_DURATION_MS = 120
DEFAULT_QUALITY = 72
DEFAULT_WAVE_HEIGHT = 26
DEFAULT_SPARKLES = 28
DEFAULT_OUTPUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "wallpaper")

PRESETS = {
    "blue": ("#8fb4cc", "#527f9f", "#2e4f68"),
    "pink": ("#e8b4c8", "#c47397", "#7d3d5e"),
    "green": ("#a9d1a2", "#5da35c", "#35683a"),
    "lime": ("#d6dd94", "#a3b04e", "#66762f"),
    "yellow": ("#edd38f", "#d3a941", "#8a6b24"),
    "cyan": ("#9ad0d3", "#439aa6", "#265d68"),
    "orange": ("#f0bd8c", "#d9853d", "#8a5322"),
    "red": ("#d96a66", "#bc2630", "#64171d"),
    "brown": ("#cbb091", "#96714a", "#573f28"),
    "purple": ("#bda3dc", "#8463b8", "#4a3472"),
    "gray": ("#c2c9cd", "#7e8b92", "#454f55"),
    "indigo": ("#8b99cc", "#4d5fa3", "#28335f"),
}


def hex_rgb(value):
    value = value.lstrip("#")
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4))


def rgb_hex(rgb):
    return "#%02x%02x%02x" % rgb


def is_hex(value):
    return re.fullmatch(r"#?[0-9a-fA-F]{6}", value.strip()) is not None


def mix(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def slugify(value):
    slug = re.sub(r"[^a-z0-9]+", "-", value.strip().lower()).strip("-")
    return slug or "wallpaper"


def derive_colors(base_value, top_value, deep_value):
    if is_hex(base_value):
        base = hex_rgb(base_value)
        top = hex_rgb(top_value) if top_value else mix(base, (255, 255, 255), 0.45)
        deep = hex_rgb(deep_value) if deep_value else mix(base, (0, 0, 0), 0.42)
        return rgb_hex(top), rgb_hex(base), rgb_hex(deep)
    preset = PRESETS.get(base_value.strip().lower())
    if preset:
        top_hex, base_hex, deep_hex = preset
        return (
            top_value if top_value and is_hex(top_value) else top_hex,
            base_hex,
            deep_value if deep_value and is_hex(deep_value) else deep_hex,
        )
    raise ValueError("Unknown color: " + base_value)


def ask_text(prompt, default=""):
    suffix = " [" + default + "]" if default else ""
    answer = input(prompt + suffix + ": ").strip()
    return answer or default


def ask_int(prompt, default, minimum, maximum):
    while True:
        raw = ask_text(prompt, str(default))
        try:
            value = int(raw)
        except ValueError:
            print("Please enter a number.")
            continue
        if minimum <= value <= maximum:
            return value
        print("Please enter a value between " + str(minimum) + " and " + str(maximum) + ".")


def ask_color(prompt, default):
    while True:
        raw = ask_text(prompt, default)
        if is_hex(raw) or raw.strip().lower() in PRESETS:
            return raw
        print("Please enter a #rrggbb color or one of: " + ", ".join(PRESETS.keys()) + ".")


def ask_optional_hex(prompt, default):
    while True:
        raw = input(prompt + " [Enter for auto (" + default + ")]: ").strip()
        if not raw:
            return ""
        if is_hex(raw):
            return raw
        print("Please enter a #rrggbb color or press Enter.")


def ask_yes_no(prompt, default):
    suffix = "[Y/n]" if default else "[y/N]"
    answer = input(prompt + " " + suffix + ": ").strip().lower()
    if not answer:
        return default
    return answer in ("y", "yes", "s", "si", "sí")


def prompt_wallpaper():
    print("Animated wallpaper generator")
    print("Presets: " + ", ".join(PRESETS.keys()))
    name = slugify(ask_text("Wallpaper name (file base name)", "blue"))
    base = ask_color("Base color (#rrggbb or preset name)", name if name in PRESETS else "blue")
    top, base_hex, deep = derive_colors(base, "", "")
    top_input = ask_optional_hex("Top color", top)
    deep_input = ask_optional_hex("Deep color", deep)
    top, base_hex, deep = derive_colors(base, top_input, deep_input)
    return {
        "name": name,
        "top": top,
        "base": base_hex,
        "deep": deep,
        "width": ask_int("Width", DEFAULT_WIDTH, 160, 3840),
        "height": ask_int("Height", DEFAULT_HEIGHT, 90, 2160),
        "frames": ask_int("Frames", DEFAULT_FRAMES, 2, 240),
        "duration": ask_int("Frame duration in ms", DEFAULT_DURATION_MS, 20, 1000),
        "quality": ask_int("WebP quality (1-100)", DEFAULT_QUALITY, 1, 100),
        "wave_height": ask_int("Wave height in px", DEFAULT_WAVE_HEIGHT, 0, 200),
        "sparkles": ask_int("Sparkle particles", DEFAULT_SPARKLES, 0, 500),
        "output_dir": ask_text("Output folder", DEFAULT_OUTPUT_DIR),
    }


def make_gradient(top, base, deep, width, height):
    strip = Image.new("RGB", (1, height))
    pixels = []
    for y in range(height):
        t = y / max(1, height - 1)
        color = mix(top, base, t / 0.55) if t < 0.55 else mix(base, deep, (t - 0.55) / 0.45 * 0.55)
        pixels.append(color)
    strip.putdata(pixels)
    return strip.resize((width, height), Image.BICUBIC).convert("RGBA")


def make_vignette(width, height):
    small_w, small_h = 96, 54
    overlay = Image.new("RGBA", (small_w, small_h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    for y in range(small_h):
        for x in range(small_w):
            dx = (x / (small_w - 1) - 0.5) * 2
            dy = (y / (small_h - 1) - 0.5) * 2
            dist = math.sqrt(dx * dx + dy * dy)
            alpha = max(0, min(0.42, (dist - 0.72) * 0.9))
            draw.point((x, y), (0, 0, 10, round(alpha * 255)))
    return overlay.resize((width, height), Image.BICUBIC)


def wave_points(base_y, amp1, amp2, freq1, freq2, phase, offset, width, height):
    points = []
    step = 16
    for x in range(0, width + step, step):
        t = x / width
        y = base_y + amp1 * math.sin(t * freq1 * math.tau + phase + offset) + amp2 * math.sin(t * freq2 * math.tau - phase * 1.7 + offset * 2)
        points.append((min(x, width), y))
    return points


def make_frame(gradient, vignette, wave_colors, sparkles, phase, width, height):
    frame = gradient.copy()
    overlay = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    crest = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    cdraw = ImageDraw.Draw(crest)
    for wave_index, (center_y, thickness, amp1, amp2, freq1, freq2, offset, color) in enumerate(wave_colors):
        top_pts = wave_points(center_y - thickness / 2, amp1, amp2, freq1, freq2, phase, offset, width, height)
        bottom_pts = wave_points(center_y + thickness / 2, amp1, amp2, freq1, freq2, phase, offset, width, height)
        draw.polygon(top_pts + list(reversed(bottom_pts)), fill=color)
        if wave_index == 0:
            cdraw.line(top_pts, fill=(255, 255, 255, min(120, color[3] + 45)), width=6)
    overlay = overlay.filter(ImageFilter.GaussianBlur(16))
    frame.alpha_composite(overlay)
    crest = crest.filter(ImageFilter.GaussianBlur(3))
    frame.alpha_composite(crest)
    if sparkles:
        sparkle_layer = Image.new("RGBA", (width, height), (0, 0, 0, 0))
        sdraw = ImageDraw.Draw(sparkle_layer)
        for (sx, sy, size, speed, offset) in sparkles:
            bounce = math.sin(phase * 2 + offset) * 0.6 + 0.4
            alpha = round(90 + 120 * bounce)
            x = sx * width
            y = ((sy - phase / math.tau * speed) % 1.0) * height
            sdraw.ellipse([x - size, y - size, x + size, y + size], fill=(255, 255, 255, alpha))
        sparkle_layer = sparkle_layer.filter(ImageFilter.GaussianBlur(1))
        frame.alpha_composite(sparkle_layer)
    frame.alpha_composite(vignette)
    return frame.convert("RGB")


def build_wallpaper(config):
    width = config["width"]
    height = config["height"]
    top, base, deep = hex_rgb(config["top"]), hex_rgb(config["base"]), hex_rgb(config["deep"])
    light = mix(base, (255, 255, 255), 0.45)
    gradient = make_gradient(top, base, deep, width, height)
    vignette = make_vignette(width, height)
    amp = config["wave_height"]
    wave_colors = [
        (height * 0.46, height * 0.20, amp * 0.85, amp * 0.35, 1.1, 2.8, 0.4, (255, 255, 255, 54)),
        (height * 0.60, height * 0.13, amp, amp * 0.4, 0.8, 2.2, 2.1, light + (34,)),
    ]
    rng = random.Random(sum(config["name"].encode()))
    sparkles = [(rng.random(), 0.30 + rng.random() * 0.42, rng.uniform(1.0, 2.6), rng.uniform(0.01, 0.03), rng.uniform(0, math.tau)) for _ in range(config["sparkles"])]
    frames = []
    for i in range(config["frames"]):
        phase = i / config["frames"] * math.tau
        frames.append(make_frame(gradient, vignette, wave_colors, sparkles, phase, width, height))
    os.makedirs(config["output_dir"], exist_ok=True)
    path = os.path.join(config["output_dir"], slugify(config["name"]) + ".webp")
    frames[0].save(path, save_all=True, append_images=frames[1:], duration=config["duration"], loop=0, quality=config["quality"], method=4)
    return path


def config_from_args(args):
    name = slugify(args.name or "blue")
    base_value = args.base or (name if name in PRESETS else "blue")
    top, base, deep = derive_colors(base_value, args.top or "", args.deep or "")
    return {
        "name": name,
        "top": top,
        "base": base,
        "deep": deep,
        "width": args.width or DEFAULT_WIDTH,
        "height": args.height or DEFAULT_HEIGHT,
        "frames": args.frames or DEFAULT_FRAMES,
        "duration": args.duration or DEFAULT_DURATION_MS,
        "quality": args.quality or DEFAULT_QUALITY,
        "wave_height": args.wave_height if args.wave_height is not None else DEFAULT_WAVE_HEIGHT,
        "sparkles": args.sparkles if args.sparkles is not None else DEFAULT_SPARKLES,
        "output_dir": args.output_dir or DEFAULT_OUTPUT_DIR,
    }


def preset_config(name):
    top, base, deep = PRESETS[name]
    return {
        "name": name,
        "top": top,
        "base": base,
        "deep": deep,
        "width": DEFAULT_WIDTH,
        "height": DEFAULT_HEIGHT,
        "frames": DEFAULT_FRAMES,
        "duration": DEFAULT_DURATION_MS,
        "quality": DEFAULT_QUALITY,
        "wave_height": DEFAULT_WAVE_HEIGHT,
        "sparkles": DEFAULT_SPARKLES,
        "output_dir": DEFAULT_OUTPUT_DIR,
    }


def report(config, path):
    size_kb = round(os.path.getsize(path) / 1024, 1)
    print("Created: " + path + " (" + str(size_kb) + " KB, " + str(config["frames"]) + " frames)")
    print(config["name"] + ": top=" + config["top"] + " base=" + config["base"] + " deep=" + config["deep"])


def main():
    parser = argparse.ArgumentParser(description="Animated WebP wallpaper generator")
    parser.add_argument("--name")
    parser.add_argument("--base", help="#rrggbb or preset name")
    parser.add_argument("--top")
    parser.add_argument("--deep")
    parser.add_argument("--width", type=int)
    parser.add_argument("--height", type=int)
    parser.add_argument("--frames", type=int)
    parser.add_argument("--duration", type=int)
    parser.add_argument("--quality", type=int)
    parser.add_argument("--wave-height", type=int)
    parser.add_argument("--sparkles", type=int)
    parser.add_argument("--output-dir")
    parser.add_argument("--all", action="store_true", help="Build every preset wallpaper")
    args = parser.parse_args()

    try:
        if args.all:
            for preset_name in PRESETS:
                config = preset_config(preset_name)
                report(config, build_wallpaper(config))
            return 0
        if any(value is not None for value in vars(args).values() if value is not None and value is not False):
            config = config_from_args(args)
            report(config, build_wallpaper(config))
            return 0
        while True:
            config = prompt_wallpaper()
            print("Name: " + config["name"] + " | Top: " + config["top"] + " | Base: " + config["base"] + " | Deep: " + config["deep"])
            print("Size: " + str(config["width"]) + "x" + str(config["height"]) + " | Frames: " + str(config["frames"]) + " | Output: " + config["output_dir"])
            if ask_yes_no("Create this wallpaper?", True):
                report(config, build_wallpaper(config))
            if not ask_yes_no("Create another wallpaper?", False):
                return 0
    except (EOFError, KeyboardInterrupt):
        print("\nCancelled.")
        return 130
    except ValueError as error:
        print("Error: " + str(error))
        return 2


if __name__ == "__main__":
    sys.exit(main())
