import asyncio
import edge_tts
import os
import subprocess
import json

scenes_vo = [
    {
        "scene": 1,
        "text": "Kabut asap kembali membubung pekat. Langit di sebagian wilayah nusantara memerah akibat kobaran api yang melahap vegetasi dan hutan. Data pemantauan mendeteksi lonjakan titik panas di area rentan, mengubah udara segar menjadi ancaman nyata bagi jutaan napas.",
        "filename": "vo_scene_1.mp3"
    },
    {
        "scene": 2,
        "text": "Berdasarkan sistem pemantauan SiPongi Kementerian Kehutanan dan BMKG melalui sensor satelit Terra, Aqua, dan NOAA-20, ratusan titik panas terpantau di enam provinsi prioritas. Walau hujan lokal sempat meredam sebagian api ke kisaran 93 titik, ancaman terbesar justru bersembunyi di bawah permukaan: bara lahan gambut yang membakar tanpa terlihat.",
        "filename": "vo_scene_2.mp3"
    },
    {
        "scene": 3,
        "text": "Di garis depan, ribuan personel gabungan Manggala Agni, TNI, Polri, dan relawan Masyarakat Peduli Api bertaruh tenaga. Mereka menyuntikkan air hingga ke dalam gambut dan menyekat rambatan api. Dari udara, pesawat patroli dan operasi modifikasi cuaca terus dipacu demi menyemai awan hujan buatan.",
        "filename": "vo_scene_3.mp3"
    },
    {
        "scene": 4,
        "text": "Namun jauh dari posko komando, ada derita yang sunyi. Di ratusan pondok pesantren pelosok Sumatera dan Kalimantan, ribuan santri terpaksa bertahan di dalam asrama yang terkepung kabut pekat. Aktivitas mengaji luar ruangan terhenti, lantunan hafalan al-Qur'an tersendat batuk, dan masker tipis menjadi benteng terakhir melawan bahaya infeksi pernapasan.",
        "filename": "vo_scene_4.mp3"
    },
    {
        "scene": 5,
        "text": "Ketika ikhtiar bumi diuji batas kemampuan, para santri melabuhkan asa pada Sang Maha Kuasa. Di atas tanah kering yang merekah, mereka bersimpuh menggelar Shalat Istisqa. Diiringi istighfar dan derai air mata, para penuntut ilmu menengadahkan tangan, mengetuk pintu langit agar rahmat hujan segera memadamkan bara dan menyucikan udara.",
        "filename": "vo_scene_5.mp3"
    },
    {
        "scene": 6,
        "text": "Karhutla adalah pengingat keras bahwa kelestarian bumi adalah tanggung jawab kita bersama. Dari ketangguhan satgas yang menembus kobaran api, hingga kesucian doa para santri di balik kabut, bumi nusantara memanggil nurani kita untuk berhenti merusak dan mulai menjaga masa depan.",
        "filename": "vo_scene_6.mp3"
    }
]

async def gen_scene(item):
    comm = edge_tts.Communicate(item["text"], "id-ID-ArdiNeural", rate="-2%", pitch="-1Hz")
    path = os.path.join("public", item["filename"])
    await comm.save(path)
    # Check duration via ffprobe
    res = subprocess.run([
        "ffprobe", "-v", "error", "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1", path
    ], capture_output=True, text=True)
    dur = float(res.stdout.strip())
    print(f"Scene {item['scene']}: {dur:.2f}s -> {path}")
    return {"scene": item["scene"], "duration": dur, "file": item["filename"]}

async def main():
    os.makedirs("public", exist_ok=True)
    results = []
    for item in scenes_vo:
        r = await gen_scene(item)
        results.append(r)
    with open("vo_durations.json", "w") as f:
        json.dump(results, f, indent=2)
    print("All VO files generated successfully!")

if __name__ == "__main__":
    asyncio.run(main())
