const mapHeat = ["#000083", "#0000D2", "#003FFD", "#00B5FD", "#2AF89A", "#87FC76", "#EAFE13", "#FDB200", "#FD5100", "#EE0000", "#9D0000", "#5A0000"];
const mapDots = { rain: [1.5, 4.5, 7.5, 10], snow: [1, 2, 3, 5], ice: [1, 2, 3, 5], mix: [1, 2, 3, 5] };
const mapLayers = {

  radar: { name: "Radar", say: "What is falling, from light to heavy", reach: "Canada and the United States", see: 0.9, scale: "radar", square: 1,
    shots: [
      { id: "RADAR_1KM_RRAI", style: "Radar-Rain_14colors", from: -120, to: 0, step: 6 },
      { id: "Radar_1km_RainPrecipRate-Extrapolation", style: "Radar-Rain_14colors", from: -20, to: 80, step: 6 }
    ],
    kinds: { id: "Radar_1km_SfcPrecipType", style: "SfcPrecipType_Dis", from: -140, to: 0, step: 6 }, key: { dots: mapDots } },

  ahead: { name: "Next 2 days", say: "The forecast: what will fall, hour by hour", see: 0.9, scale: "model", square: 2.5,
    shots: [{ id: "HRDPS.CONTINENTAL_RT", style: "PRECIPPRTMMH-LINEAR", from: -60, to: 2880, step: 60 }],
    kinds: { id: "HRDPS-WEonG_2.5km_DominantPrecipType", style: "DominantPrecipType_Dis", from: -60, to: 2880, step: 60 }, key: { dots: mapDots },
    world: { say: "The world's forecast: what will fall, hour by hour", square: 15,
      shots: [{ id: "GDPS_15km_PrecipRate", style: "PRECIPPRTMMH-LINEAR", from: -60, to: 2880, step: 60 }],
      kinds: { id: "GDPS-WEonG_15km_DominantPrecipType", style: "DominantPrecipType_Dis", from: -60, to: 2880, step: 60 } } },

  fell: { name: "Fell in 24 h", say: "Rain and melted snow, mm (1 mm is about 1 cm of snow)", reach: "Canada and the northern United States", see: 0.7, fine: 0.5, soft: true,
    shots: [
      { id: "HRDPA-Prelim_2.5km_Precip-Accum24h-T06Z", style: "CAPA24-LINEAR", from: -5760, to: 0, step: 1440 },
      { id: "HRDPA-Prelim_2.5km_Precip-Accum24h-T12Z", style: "CAPA24-LINEAR", from: -5760, to: 0, step: 1440 }
    ],
    key: { colours: ["#B8CDF0", "#A5CAFE", "#69A2FE", "#1AAEE3", "#27E4D5", "#3EF8BF", "#95FE69", "#FEEC00", "#FE5800", "#E80000", "#9E0000", "#0B0000"], marks: { 0: "0.1", 21: "10", 43: "40", 64: "70", 100: "150" } } },
  coming: { name: "Snow to come", say: "Snow adding up over this forecast, cm", reach: "Canada and the northern United States", see: 0.7, fine: 0.5, soft: true,
    shots: [{ id: "HRDPS.CONTINENTAL_SN", style: "Snow-Accum_0to100cm_BlueRed", from: 0, to: 2880, step: 180 }], last: true,
    key: { colours: ["#000078", "#0001C7", "#0026FD", "#0098FD", "#17EDE6", "#67FC96", "#C3FD3A", "#F6D607", "#FD8100", "#FD2500", "#CE0300", "#840000"], marks: { 0: "0.1", 23: "1", 46: "7.5", 69: "20", 100: "100" } } },

  clouds: { name: "Clouds", say: "How much of the sky is covered", see: 0.7, fine: 0.5, square: 2.5, soft: true,
    shots: [{ id: "HRDPS.CONTINENTAL_NT", style: "CLOUD", from: -60, to: 2880, step: 120 }],
    key: { colours: ["#1E1E1E", "#575757", "#7C7C7C", "#ABABAB", "#D9D9D9", "#F0F0F0"], marks: { 0: "Clear", 50: "Half", 100: "Covered" } },
    world: { say: "How much of the sky is covered - the world, 10 days", square: 15,
      shots: [{ id: "GDPS_15km_TotalCloudCover", style: "CLOUD", from: -60, to: 2880, step: 120 }, { id: "GDPS_15km_TotalCloudCover", style: "CLOUD", from: 2880, to: 14400, at: 1080 }] } },
  space: { name: "Satellite", say: "The clouds seen from space", reach: "the Americas", see: 0.75, fine: 1,
    shots: [{ id: "GOES-East_1km_DayVis-NightIR", west: "GOES-West_1km_DayVis-NightIR", style: "", from: -240, to: 0, step: 20 }] },

  warm: { name: "Temperature", say: "Air temperature, °C", see: 0.6, fine: 0.5, square: 2.5,
    shots: [{ id: "HRDPS.CONTINENTAL_TT", style: "TEMPERATURE-LINEAR", from: -60, to: 2880, step: 120 }],
    key: { colours: mapHeat, marks: { 0: "-40°", 25: "-20°", 50: "0°", 75: "20°", 100: "40°" } },
    world: { say: "Air temperature, °C - the world, 10 days", square: 15, soft: true,
      shots: [{ id: "GDPS_15km_AirTemp_2m", style: "TEMPERATURE-LINEAR", from: -60, to: 2880, step: 120 }, { id: "GDPS_15km_AirTemp_2m", style: "TEMPERATURE-LINEAR", from: 2880, to: 14400, at: 1080 }] } },
  wind: { name: "Wind", say: "Wind speed, km/h - the lines go where the wind goes", see: 0.55, fine: 0.5, square: 2.5, flow: true,
    shots: [{ id: "HRDPS.CONTINENTAL_WSPD", style: "WINDSPEEDKMH-LINEAR", from: -60, to: 2880, step: 120 }],
    key: { colours: ["#000078", "#0002CC", "#003BFD", "#03B3FA", "#2CFCD1", "#90FC6D", "#E2EB1B", "#FDA300", "#FD3F00", "#D70800", "#8B0000", "#580000"], marks: { 0: "0", 27: "30", 55: "60", 82: "90", 100: "110" } },
    world: { say: "Wind speed, km/h - the world, 10 days", square: 15, soft: true,
      shots: [{ id: "GDPS_15km_WindSpeed_10m", style: "WINDSPEEDKMH-LINEAR", from: -60, to: 2880, step: 120 }, { id: "GDPS_15km_WindSpeed_10m", style: "WINDSPEEDKMH-LINEAR", from: 2880, to: 14400, at: 1080 }] } },

  smoke: { name: "Smoke", say: "Fine dust and smoke, µg/m³ - the triangles are fires", reach: "North America", see: 0.55, fine: 1, soft: true, also: { id: "WildfireHotspots", style: "HOTSPOTS" },
    shots: [{ id: "RAQDPS.SFC_PM2.5", style: "PM2.5_0to100ugm3_Dis", from: -60, to: 2880, step: 120 }],
    key: { colours: ["#21C5F5", "#1A97CB", "#0D6796", "#FFFF38", "#FFCC2F", "#FF9B41", "#FF686A", "#FF3B3B", "#FF0000", "#CC0814", "#650205"], marks: { 0: "1", 27: "30", 55: "60", 100: "100+" } } },

  alerts: { name: "Warnings", say: "On now - tap a colour to read it", reach: "Canada", see: 0.6, fine: 1, still: { id: "Current-Alerts", style: "" },
    key: { kinds: { "Red": "#E03030", "Orange": "#FF9100", "Yellow": "#FFFF00", "Statement": "#D9D9D9" } } },

  bolts: { name: "Lightning", say: "The last 3 hours - nothing on the map means no lightning", reach: "Canada and the United States", see: 0.85, fine: 1,
    shots: [{ id: "Lightning_2.5km_Density", style: "Lightning", from: -180, to: 0, step: 10 }],
    key: { colours: ["#000078", "#0028FD", "#009AFD", "#0DFCF0", "#66FC97", "#FBDA02", "#FD8000", "#FD2400", "#850000"], marks: { 0: "A little", 100: "A lot" } } }
};
