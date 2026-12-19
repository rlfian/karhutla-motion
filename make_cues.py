import json

B = [17.5, 40.0, 60.5, 82.0, 103.0]
DUR = 120.0
FPS = 30

ev = {
    "s1_hook": 0.0,
    "s1_fire_slam": 2.0,
    "s1_map_alert": 7.5,
    "s1_danger": 12.5,
    "s2_sat_scan": 18.0,
    "s2_counter_hotspot": 22.5,
    "s2_provinces": 28.5,
    "s2_peat_alarm": 34.5,
    "s3_ground_assault": 40.5,
    "s3_water_jet": 47.0,
    "s3_cloud_seeding": 53.5,
    "s4_sanctuary_enter": 61.0,
    "s4_santri_mask": 67.0,
    "s4_quran_stop": 73.5,
    "s5_istisqa_sujud": 82.5,
    "s5_prayer_climax": 91.0,
    "s5_thunder_build": 97.5,
    "s6_first_rain": 103.5,
    "s6_nature_revival": 110.5,
    "s6_final_reflection": 115.5
}

sfx = [
    # Scene 1
    {"t": 0.0, "type": "impact", "gain": 0.95},
    {"t": 2.0, "type": "whoosh", "d": 0.8, "gain": 0.85},
    {"t": 2.2, "type": "thud", "gain": 0.8},
    {"t": 7.5, "type": "pop", "gain": 0.7},
    {"t": 12.5, "type": "bell", "f": 440, "gain": 0.65},
    
    # Transitions whoosh + thud
    {"t": 17.18, "type": "whoosh", "d": 0.5, "gain": 0.85},
    {"t": 17.5, "type": "thud", "gain": 0.6},
    
    # Scene 2
    {"t": 18.2, "type": "tick", "gain": 0.7},
    {"t": 22.5, "type": "ticks", "d": 2.0, "step": 0.1, "gain": 0.75},
    {"t": 24.5, "type": "bell", "f": 880, "gain": 0.7},
    {"t": 28.5, "type": "pop", "gain": 0.7},
    {"t": 34.5, "type": "thud", "gain": 0.85},
    {"t": 35.0, "type": "shimmer", "d": 2.0, "gain": 0.6},
    
    # Transitions
    {"t": 39.68, "type": "whoosh", "d": 0.5, "gain": 0.85},
    {"t": 40.0, "type": "thud", "gain": 0.6},
    
    # Scene 3
    {"t": 40.5, "type": "impact", "gain": 0.8},
    {"t": 47.0, "type": "whoosh", "d": 1.2, "gain": 0.75},
    {"t": 47.5, "type": "plink", "gain": 0.7},
    {"t": 53.5, "type": "whoosh", "d": 1.5, "gain": 0.8},
    
    # Transitions
    {"t": 60.18, "type": "whoosh", "d": 0.5, "gain": 0.85},
    {"t": 60.5, "type": "thud", "gain": 0.6},
    
    # Scene 4
    {"t": 61.2, "type": "bell", "f": 523, "gain": 0.7},
    {"t": 67.0, "type": "thud", "gain": 0.6},
    {"t": 73.5, "type": "shimmer", "d": 2.5, "gain": 0.5},
    
    # Transitions
    {"t": 81.68, "type": "whoosh", "d": 0.5, "gain": 0.85},
    {"t": 82.0, "type": "thud", "gain": 0.6},
    
    # Scene 5
    {"t": 82.5, "type": "impact", "gain": 0.75},
    {"t": 91.0, "type": "bell", "f": 659, "gain": 0.8},
    {"t": 97.5, "type": "riser", "d": 3.0, "gain": 0.85},
    
    # Transitions
    {"t": 102.68, "type": "whoosh", "d": 0.5, "gain": 0.85},
    {"t": 103.0, "type": "thud", "gain": 0.6},
    
    # Scene 6
    {"t": 103.5, "type": "plink", "gain": 0.9},
    {"t": 104.2, "type": "plink", "gain": 0.85},
    {"t": 105.0, "type": "sparkle", "gain": 0.8},
    {"t": 110.5, "type": "sparkle", "gain": 0.85},
    {"t": 118.5, "type": "sparkle", "gain": 0.9}
]

vo_cues = [
    {"scene": 1, "t": 0.8, "file": "vo_scene_1.mp3"},
    {"scene": 2, "t": 17.8, "file": "vo_scene_2.mp3"},
    {"scene": 3, "t": 40.3, "file": "vo_scene_3.mp3"},
    {"scene": 4, "t": 60.8, "file": "vo_scene_4.mp3"},
    {"scene": 5, "t": 82.4, "file": "vo_scene_5.mp3"},
    {"scene": 6, "t": 103.4, "file": "vo_scene_6.mp3"}
]

music = {
    "bpm": 110,
    "bars": [
        "Dm", "Bb", "Gm", "A",     # Intro/Hook (dramatic minor tension)
        "Dm", "F",  "C",  "A",     # Scene 2 (data / radar)
        "Dm", "Bb", "C",  "Dm",    # Scene 3 (tactical / satgas)
        "Gm", "Dm", "Eb", "Fsus4", # Scene 4 (emotional / pesantren santri)
        "Dm", "Bb", "Gm", "A",     # Scene 5 (istisqa prayer build up)
        "Bb", "C",  "Dm", "Dmaj"   # Scene 6 (resolution / hope / rain)
    ],
    "breaks": [[60.5, 64.0], [102.5, 105.0]],
    "build": [97.0, 102.5],
    "final": 118.5,
    "final_chord": "Dm",
    "arp_from": 17.5,
    "hat_from": 4.0,
    "clap_from": 8.0
}

data = {
    "dur": DUR,
    "fps": FPS,
    "bounds": B,
    "ev": ev,
    "sfx": sfx,
    "vo_cues": vo_cues,
    "music": music
}

with open("src/cues.json", "w") as f:
    json.dump(data, f, indent=2)

print("cues.json generated with duration:", DUR)
