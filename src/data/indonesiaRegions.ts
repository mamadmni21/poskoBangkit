export interface RegionCity {
  name: string;
  lat: number;
  lng: number;
  sampleDistricts?: string[];
}

export interface IndonesiaProvince {
  province: string;
  regencies: RegionCity[];
}

// Bounding box covering Indonesia archipelago (Sabang to Merauke, Miangas to Rote)
const ID_LNG_MIN = 94.5;
const ID_LNG_MAX = 141.5;
const ID_LAT_MAX = 6.3;
const ID_LAT_MIN = -11.3;

export function projectLatLngToMapXY(lat: number, lng: number): { x: number; y: number } {
  const normX = (lng - ID_LNG_MIN) / (ID_LNG_MAX - ID_LNG_MIN);
  const normY = (ID_LAT_MAX - lat) / (ID_LAT_MAX - ID_LAT_MIN);
  return {
    x: Math.max(30, Math.min(770, Math.round(30 + normX * 740))),
    y: Math.max(30, Math.min(410, Math.round(30 + normY * 380))),
  };
}

export function mapXYToLatLng(x: number, y: number): { lat: number; lng: number } {
  const normX = Math.max(0, Math.min(1, (x - 30) / 740));
  const normY = Math.max(0, Math.min(1, (y - 30) / 380));
  return {
    lat: Number((ID_LAT_MAX - normY * (ID_LAT_MAX - ID_LAT_MIN)).toFixed(4)),
    lng: Number((ID_LNG_MIN + normX * (ID_LNG_MAX - ID_LNG_MIN)).toFixed(4)),
  };
}

export const INDONESIA_PROVINCES: IndonesiaProvince[] = [
  {
    province: 'Aceh',
    regencies: [
      { name: 'Kota Banda Aceh', lat: 5.5483, lng: 95.3238, sampleDistricts: ['Baiturrahman', 'Kuta Alam', 'Syiah Kuala'] },
      { name: 'Kabupaten Aceh Besar', lat: 5.3833, lng: 95.5167 },
      { name: 'Kabupaten Aceh Utara', lat: 5.0491, lng: 97.3193 },
      { name: 'Kabupaten Aceh Tengah', lat: 4.6295, lng: 96.8425 },
      { name: 'Kota Lhokseumawe', lat: 5.1801, lng: 97.1507 },
    ],
  },
  {
    province: 'Sumatera Utara',
    regencies: [
      { name: 'Kota Medan', lat: 3.5952, lng: 98.6722, sampleDistricts: ['Medan Baru', 'Medan Johor', 'Medan Marelan'] },
      { name: 'Kabupaten Deli Serdang', lat: 3.45, lng: 98.85 },
      { name: 'Kabupaten Karo', lat: 3.105, lng: 98.49 },
      { name: 'Kabupaten Tapanuli Tengah', lat: 1.75, lng: 98.82 },
      { name: 'Kota Pematangsiantar', lat: 2.9595, lng: 99.0687 },
      { name: 'Kabupaten Nias', lat: 1.0333, lng: 97.7667 },
    ],
  },
  {
    province: 'Sumatera Barat',
    regencies: [
      { name: 'Kota Padang', lat: -0.9471, lng: 100.4172, sampleDistricts: ['Padang Barat', 'Koto Tangah', 'Lubuk Begalung'] },
      { name: 'Kabupaten Agam', lat: -0.25, lng: 100.1667 },
      { name: 'Kabupaten Tanah Datar', lat: -0.455, lng: 100.59 },
      { name: 'Kota Bukittinggi', lat: -0.3056, lng: 100.3692 },
      { name: 'Kabupaten Pesisir Selatan', lat: -1.35, lng: 100.58 },
      { name: 'Kabupaten Kepulauan Mentawai', lat: -2.0833, lng: 99.65 },
    ],
  },
  {
    province: 'Riau',
    regencies: [
      { name: 'Kota Pekanbaru', lat: 0.5071, lng: 101.4478, sampleDistricts: ['Tampan', 'Rumbai', 'Marpoyan Damai'] },
      { name: 'Kabupaten Kampar', lat: 0.33, lng: 101.02 },
      { name: 'Kabupaten Rokan Hulu', lat: 0.88, lng: 100.48 },
      { name: 'Kota Dumai', lat: 1.667, lng: 101.45 },
    ],
  },
  {
    province: 'Kepulauan Riau',
    regencies: [
      { name: 'Kota Batam', lat: 1.0456, lng: 104.0305, sampleDistricts: ['Batam Kota', 'Sekupang', 'Batu Aji'] },
      { name: 'Kota Tanjungpinang', lat: 0.9167, lng: 104.45 },
      { name: 'Kabupaten Natuna', lat: 3.91, lng: 108.38 },
    ],
  },
  {
    province: 'Jambi',
    regencies: [
      { name: 'Kota Jambi', lat: -1.6101, lng: 103.6131, sampleDistricts: ['Telanaipura', 'Jambi Timur', 'Kota Baru'] },
      { name: 'Kabupaten Kerinci', lat: -2.0833, lng: 101.4333 },
      { name: 'Kabupaten Batanghari', lat: -1.72, lng: 103.26 },
    ],
  },
  {
    province: 'Sumatera Selatan',
    regencies: [
      { name: 'Kota Palembang', lat: -2.9761, lng: 104.7754, sampleDistricts: ['Ilir Timur I', 'Seberang Ulu I', 'Sukarami'] },
      { name: 'Kabupaten Ogan Komering Ilir', lat: -3.38, lng: 105.05 },
      { name: 'Kabupaten Muara Enim', lat: -3.65, lng: 103.78 },
      { name: 'Kota Lubuklinggau', lat: -3.2967, lng: 102.8614 },
    ],
  },
  {
    province: 'Kepulauan Bangka Belitung',
    regencies: [
      { name: 'Kota Pangkalpinang', lat: -2.1316, lng: 106.1169 },
      { name: 'Kabupaten Belitung', lat: -2.75, lng: 107.65 },
    ],
  },
  {
    province: 'Bengkulu',
    regencies: [
      { name: 'Kota Bengkulu', lat: -3.7928, lng: 102.2608 },
      { name: 'Kabupaten Rejang Lebong', lat: -3.47, lng: 102.53 },
    ],
  },
  {
    province: 'Lampung',
    regencies: [
      { name: 'Kota Bandar Lampung', lat: -5.4292, lng: 105.261, sampleDistricts: ['Tanjungkarang Pusat', 'Telukbetung Selatan', 'Sukarame'] },
      { name: 'Kabupaten Lampung Selatan', lat: -5.73, lng: 105.59 },
      { name: 'Kabupaten Tanggamus', lat: -5.48, lng: 104.64 },
    ],
  },
  {
    province: 'DKI Jakarta',
    regencies: [
      { name: 'Kota Jakarta Pusat', lat: -6.1865, lng: 106.8341, sampleDistricts: ['Menteng', 'Tanah Abang', 'Gambir'] },
      { name: 'Kota Jakarta Selatan', lat: -6.2615, lng: 106.8106, sampleDistricts: ['Pasar Minggu', 'Tebet', 'Kebayoran Baru'] },
      { name: 'Kota Jakarta Timur', lat: -6.225, lng: 106.9004, sampleDistricts: ['Jatinegara', 'Cakung', 'Kramat Jati'] },
      { name: 'Kota Jakarta Utara', lat: -6.1384, lng: 106.8639, sampleDistricts: ['Penjaringan', 'Cilincing', 'Tanjung Priok'] },
      { name: 'Kota Jakarta Barat', lat: -6.1674, lng: 106.7637, sampleDistricts: ['Cengkareng', 'Grogol Petamburan', 'Kalideres'] },
      { name: 'Kabupaten Kepulauan Seribu', lat: -5.74, lng: 106.58 },
    ],
  },
  {
    province: 'Banten',
    regencies: [
      { name: 'Kota Tangerang', lat: -6.1702, lng: 106.6403 },
      { name: 'Kota Tangerang Selatan', lat: -6.2886, lng: 106.7179 },
      { name: 'Kabupaten Pandeglang', lat: -6.3089, lng: 106.1066 },
      { name: 'Kabupaten Lebak', lat: -6.5644, lng: 106.2522 },
      { name: 'Kota Serang', lat: -6.1104, lng: 106.1639 },
    ],
  },
  {
    province: 'Jawa Barat',
    regencies: [
      { name: 'Kota Bandung', lat: -6.9175, lng: 107.6191, sampleDistricts: ['Coblong', 'Cicendo', 'Buahbatu'] },
      { name: 'Kabupaten Bandung', lat: -7.02, lng: 107.52, sampleDistricts: ['Dayeuhkolot', 'Baleendah', 'Bojongsoang'] },
      { name: 'Kabupaten Cianjur', lat: -6.8204, lng: 107.1425, sampleDistricts: ['Cugenang', 'Cianjur', 'Warungkondang'] },
      { name: 'Kabupaten Garut', lat: -7.2279, lng: 107.9087 },
      { name: 'Kota Bekasi', lat: -6.2383, lng: 106.9756 },
      { name: 'Kabupaten Bogor', lat: -6.5971, lng: 106.806 },
      { name: 'Kabupaten Sukabumi', lat: -6.9277, lng: 106.93 },
      { name: 'Kabupaten Cirebon', lat: -6.732, lng: 108.5523 },
    ],
  },
  {
    province: 'Jawa Tengah',
    regencies: [
      { name: 'Kabupaten Demak', lat: -6.9125, lng: 110.56, sampleDistricts: ['Sayung', 'Karangtengah', 'Wonosalam', 'Mranggen', 'Bonang'] },
      { name: 'Kota Semarang', lat: -6.9667, lng: 110.4167, sampleDistricts: ['Genuk', 'Semarang Utara', 'Banyumanik'] },
      { name: 'Kabupaten Kudus', lat: -6.8048, lng: 110.8405 },
      { name: 'Kabupaten Pati', lat: -6.7559, lng: 111.038 },
      { name: 'Kabupaten Pekalongan', lat: -6.8898, lng: 109.6746 },
      { name: 'Kota Surakarta', lat: -7.5755, lng: 110.8243 },
      { name: 'Kabupaten Cilacap', lat: -7.7279, lng: 109.0079 },
      { name: 'Kabupaten Magelang', lat: -7.4797, lng: 110.2177 },
    ],
  },
  {
    province: 'DI Yogyakarta',
    regencies: [
      { name: 'Kota Yogyakarta', lat: -7.7956, lng: 110.3695, sampleDistricts: ['Gondokusuman', 'Umbulharjo', 'Jetis'] },
      { name: 'Kabupaten Sleman', lat: -7.7167, lng: 110.35, sampleDistricts: ['Cangkringan', 'Pakem', 'Depok'] },
      { name: 'Kabupaten Bantul', lat: -7.8881, lng: 110.3288 },
      { name: 'Kabupaten Gunungkidul', lat: -7.9667, lng: 110.6 },
    ],
  },
  {
    province: 'Jawa Timur',
    regencies: [
      { name: 'Kota Surabaya', lat: -7.2575, lng: 112.7521, sampleDistricts: ['Gubeng', 'Wonokromo', 'Rungkut'] },
      { name: 'Kabupaten Sidoarjo', lat: -7.4478, lng: 112.7183 },
      { name: 'Kabupaten Malang', lat: -8.1333, lng: 112.5667 },
      { name: 'Kabupaten Lumajang', lat: -8.1335, lng: 113.2248, sampleDistricts: ['Pronojiwo', 'Candipuro', 'Pasirian'] },
      { name: 'Kabupaten Bojonegoro', lat: -7.1502, lng: 111.8817 },
      { name: 'Kabupaten Banyuwangi', lat: -8.2192, lng: 114.3691 },
    ],
  },
  {
    province: 'Bali',
    regencies: [
      { name: 'Kota Denpasar', lat: -8.6705, lng: 115.2126, sampleDistricts: ['Denpasar Selatan', 'Denpasar Barat', 'Denpasar Timur'] },
      { name: 'Kabupaten Badung', lat: -8.5819, lng: 115.1771 },
      { name: 'Kabupaten Karangasem', lat: -8.4467, lng: 115.6128 },
      { name: 'Kabupaten Buleleng', lat: -8.112, lng: 115.0882 },
    ],
  },
  {
    province: 'Nusa Tenggara Barat',
    regencies: [
      { name: 'Kota Mataram', lat: -8.5833, lng: 116.1167 },
      { name: 'Kabupaten Lombok Utara', lat: -8.3522, lng: 116.1544 },
      { name: 'Kabupaten Lombok Timur', lat: -8.53, lng: 116.53 },
      { name: 'Kabupaten Bima', lat: -8.46, lng: 118.7267 },
    ],
  },
  {
    province: 'Nusa Tenggara Timur',
    regencies: [
      { name: 'Kota Kupang', lat: -10.1772, lng: 123.607 },
      { name: 'Kabupaten Flores Timur', lat: -8.35, lng: 122.98 },
      { name: 'Kabupaten Lembata', lat: -8.41, lng: 123.48 },
      { name: 'Kabupaten Manggarai', lat: -8.61, lng: 120.46 },
    ],
  },
  {
    province: 'Kalimantan Barat',
    regencies: [
      { name: 'Kota Pontianak', lat: -0.0263, lng: 109.3425 },
      { name: 'Kabupaten Sintang', lat: 0.0667, lng: 111.5 },
      { name: 'Kabupaten Ketapang', lat: -1.85, lng: 109.98 },
    ],
  },
  {
    province: 'Kalimantan Tengah',
    regencies: [
      { name: 'Kota Palangka Raya', lat: -2.2136, lng: 113.9108 },
      { name: 'Kabupaten Kotawaringin Timur', lat: -2.53, lng: 112.95 },
    ],
  },
  {
    province: 'Kalimantan Selatan',
    regencies: [
      { name: 'Kota Banjarmasin', lat: -3.3186, lng: 114.5944 },
      { name: 'Kabupaten Banjar', lat: -3.41, lng: 114.85 },
      { name: 'Kabupaten Hulu Sungai Tengah', lat: -2.58, lng: 115.38 },
    ],
  },
  {
    province: 'Kalimantan Timur',
    regencies: [
      { name: 'Kota Samarinda', lat: -0.5022, lng: 117.1536 },
      { name: 'Kota Balikpapan', lat: -1.2379, lng: 116.8529 },
      { name: 'Kabupaten Penajam Paser Utara', lat: -1.28, lng: 116.72 },
      { name: 'Kabupaten Kutai Kartanegara', lat: -0.44, lng: 116.98 },
    ],
  },
  {
    province: 'Kalimantan Utara',
    regencies: [
      { name: 'Kota Tarakan', lat: 3.327, lng: 117.578 },
      { name: 'Kabupaten Bulungan', lat: 2.84, lng: 117.36 },
    ],
  },
  {
    province: 'Sulawesi Utara',
    regencies: [
      { name: 'Kota Manado', lat: 1.4748, lng: 124.8421 },
      { name: 'Kabupaten Kepulauan Sitaro', lat: 2.75, lng: 125.41 },
      { name: 'Kota Bitung', lat: 1.4451, lng: 125.1825 },
    ],
  },
  {
    province: 'Gorontalo',
    regencies: [
      { name: 'Kota Gorontalo', lat: 0.5435, lng: 123.0568 },
      { name: 'Kabupaten Bone Bolango', lat: 0.55, lng: 123.22 },
    ],
  },
  {
    province: 'Sulawesi Tengah',
    regencies: [
      { name: 'Kota Palu', lat: -0.8917, lng: 119.8707 },
      { name: 'Kabupaten Sigi', lat: -1.16, lng: 119.91 },
      { name: 'Kabupaten Donggala', lat: -0.66, lng: 119.74 },
    ],
  },
  {
    province: 'Sulawesi Barat',
    regencies: [
      { name: 'Kabupaten Mamuju', lat: -2.6775, lng: 118.8861 },
      { name: 'Kabupaten Majene', lat: -3.54, lng: 118.97 },
    ],
  },
  {
    province: 'Sulawesi Selatan',
    regencies: [
      { name: 'Kota Makassar', lat: -5.1477, lng: 119.4327, sampleDistricts: ['Tamalanrea', 'Panakkukang', 'Rappocini'] },
      { name: 'Kabupaten Luwu Utara', lat: -2.55, lng: 120.33 },
      { name: 'Kabupaten Gowa', lat: -5.22, lng: 119.48 },
    ],
  },
  {
    province: 'Sulawesi Tenggara',
    regencies: [
      { name: 'Kota Kendari', lat: -3.9985, lng: 122.5129 },
      { name: 'Kabupaten Konawe', lat: -3.86, lng: 122.05 },
    ],
  },
  {
    province: 'Maluku',
    regencies: [
      { name: 'Kota Ambon', lat: -3.6954, lng: 128.1814 },
      { name: 'Kabupaten Maluku Tengah', lat: -3.28, lng: 128.96 },
    ],
  },
  {
    province: 'Maluku Utara',
    regencies: [
      { name: 'Kota Ternate', lat: 0.7893, lng: 127.3676 },
      { name: 'Kabupaten Halmahera Barat', lat: 1.07, lng: 127.47 },
    ],
  },
  {
    province: 'Papua',
    regencies: [
      { name: 'Kota Jayapura', lat: -2.5916, lng: 140.669 },
      { name: 'Kabupaten Jayapura', lat: -2.57, lng: 140.51 },
    ],
  },
  {
    province: 'Papua Barat',
    regencies: [
      { name: 'Kabupaten Manokwari', lat: -0.8615, lng: 134.062 },
    ],
  },
  {
    province: 'Papua Barat Daya',
    regencies: [
      { name: 'Kota Sorong', lat: -0.8762, lng: 131.2558 },
    ],
  },
  {
    province: 'Papua Tengah',
    regencies: [
      { name: 'Kabupaten Mimika', lat: -4.5468, lng: 136.887 },
      { name: 'Kabupaten Nabire', lat: -3.36, lng: 135.5 },
    ],
  },
  {
    province: 'Papua Selatan',
    regencies: [
      { name: 'Kabupaten Merauke', lat: -8.4932, lng: 140.4018 },
    ],
  },
  {
    province: 'Papua Pegunungan',
    regencies: [
      { name: 'Kabupaten Jayawijaya', lat: -4.0833, lng: 138.95 },
    ],
  },
];

export function findNearestRegion(
  lat: number,
  lng: number
): { province: string; regency: string; districtHint: string; distanceDeg: number } {
  let best = {
    province: 'Jawa Tengah',
    regency: 'Kabupaten Demak',
    districtHint: 'Sayung',
    distanceDeg: Infinity,
  };

  for (const prov of INDONESIA_PROVINCES) {
    for (const reg of prov.regencies) {
      const d = Math.hypot(lat - reg.lat, lng - reg.lng);
      if (d < best.distanceDeg) {
        best = {
          province: prov.province,
          regency: reg.name,
          districtHint: reg.sampleDistricts?.[0] || reg.name.replace(/^(Kota|Kabupaten)\s+/i, ''),
          distanceDeg: d,
        };
      }
    }
  }
  return best;
}

export function findProvinceForRegency(regencyName: string): string | null {
  const target = regencyName.trim().toLowerCase();
  for (const prov of INDONESIA_PROVINCES) {
    if (prov.regencies.some((r) => r.name.toLowerCase() === target)) {
      return prov.province;
    }
  }
  return null;
}

export function findCoordsForRegency(regencyName: string): { lat: number; lng: number } | null {
  const target = regencyName.trim().toLowerCase();
  for (const prov of INDONESIA_PROVINCES) {
    const found = prov.regencies.find((r) => r.name.toLowerCase() === target);
    if (found) return { lat: found.lat, lng: found.lng };
  }
  return null;
}

export interface GpsAreaDetectionResult {
  lat: number;
  lng: number;
  province: string;
  regency: string;
  district: string;
  source: 'gps_geocoded' | 'gps_nearest';
}

export async function detectDeviceAreaAndLocation(): Promise<GpsAreaDetectionResult> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    throw new Error('GPS_UNSUPPORTED');
  }

  const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 8000,
      maximumAge: 60000,
    });
  });

  const lat = Number(pos.coords.latitude.toFixed(5));
  const lng = Number(pos.coords.longitude.toFixed(5));
  const nearest = findNearestRegion(lat, lng);

  // Try reverse-geocoding via OpenStreetMap Nominatim with short timeout; fallback cleanly to nearest region
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=id`,
      { signal: controller.signal }
    );
    clearTimeout(timer);

    if (res.ok) {
      const json = (await res.json()) as {
        address?: {
          state?: string;
          city?: string;
          county?: string;
          municipality?: string;
          state_district?: string;
          suburb?: string;
          village?: string;
          town?: string;
        };
      };
      const addr = json.address || {};
      const detectedRegency =
        addr.city || addr.county || addr.state_district || nearest.regency;
      const detectedDistrict =
        addr.municipality || addr.suburb || addr.village || addr.town || nearest.districtHint;
      const detectedProvince = addr.state || nearest.province;

      return {
        lat,
        lng,
        province: detectedProvince,
        regency: detectedRegency,
        district: detectedDistrict,
        source: 'gps_geocoded',
      };
    }
  } catch {
    // Offline or blocked — fall back seamlessly to nearest Indonesian regency
  }

  return {
    lat,
    lng,
    province: nearest.province,
    regency: nearest.regency,
    district: nearest.districtHint,
    source: 'gps_nearest',
  };
}
