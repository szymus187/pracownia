// Pracownia: ilustracja modowa. Rysunki lekcji (SVG) i arkusze ćwiczeń (PNG A4).
// Plik generowany: pracownia-plany/ilustracja-dowody/build.py skleja dane sylwetek z tym źródłem.
// Rysunki są w kresce: stare linie czarne, linie nowego kroku w kolorze Pracowni (róż #FF2E93 albo tiffany, kolor.js),
// linie pomocnicze przerywane.
(function () {
'use strict';
// Sylwetki z pakietu (1-sylwetka/svg/sylwetka-przod-czysta.svg, 7-pozy/svg/poza-biodro-czysta.svg), układ 2480 × 3508.
const CROQ_PRZOD = [
  ['l', 'M1240 230C1267 230 1300 229 1320 247C1343 267 1349 301 1354 330C1359 363 1355 397 1350 430C1347 458 1340 485 1330 511C1323 528 1310 542 1300 558C1298 569 1294 580 1294 591C1292 610 1287 631 1295 648C1304 666 1322 678 1340 686C1370 699 1403 700 1434 706C1458 711 1484 712 1507 721C1523 728 1541 736 1548 751C1563 787 1566 827 1571 865C1578 915 1580 965 1584 1015C1590 1071 1594 1127 1601 1182C1607 1233 1619 1282 1624 1333C1632 1408 1631 1485 1638 1560C1640 1590 1649 1620 1651 1650C1653 1684 1654 1718 1649 1751C1646 1773 1642 1797 1628 1814C1622 1821 1608 1812 1604 1804C1594 1779 1595 1751 1591 1724C1587 1696 1582 1668 1581 1640C1580 1616 1586 1591 1584 1567C1578 1500 1566 1433 1558 1366C1550 1305 1542 1244 1534 1182C1527 1127 1522 1071 1514 1015C1509 978 1504 941 1494 905C1491 894 1482 885 1476 875C1473 894 1471 913 1469 932C1466 952 1466 972 1461 992C1452 1028 1437 1063 1427 1099C1419 1127 1406 1154 1407 1182C1408 1222 1421 1262 1434 1300C1451 1348 1486 1390 1497 1440C1507 1481 1500 1525 1497 1567C1493 1634 1484 1701 1477 1767C1469 1846 1462 1924 1451 2001C1439 2080 1416 2156 1409 2235C1404 2291 1414 2347 1416 2402C1416 2441 1418 2480 1416 2519C1410 2603 1402 2687 1394 2770C1385 2862 1371 2952 1365 3044C1364 3064 1369 3084 1372 3104C1376 3129 1384 3153 1385 3178C1386 3195 1386 3214 1377 3228C1371 3237 1358 3237 1347 3238C1336 3239 1321 3240 1314 3231C1304 3220 1305 3203 1305 3188C1306 3154 1316 3121 1315 3088C1315 3060 1305 3032 1304 3004C1300 2937 1301 2870 1298 2804C1296 2726 1288 2648 1287 2570C1286 2503 1290 2436 1290 2369C1291 2324 1292 2280 1290 2235C1287 2146 1282 2057 1277 1968C1272 1896 1267 1823 1260 1751C1255 1700 1247 1650 1240 1600C1233 1650 1225 1700 1220 1751C1213 1823 1208 1896 1203 1968C1198 2057 1193 2146 1190 2235C1188 2280 1189 2324 1190 2369C1190 2436 1194 2503 1193 2570C1192 2648 1184 2726 1182 2804C1179 2870 1180 2937 1176 3004C1175 3032 1165 3060 1165 3088C1164 3121 1174 3154 1175 3188C1175 3203 1176 3220 1166 3231C1159 3240 1144 3239 1133 3238C1122 3237 1109 3237 1103 3228C1094 3214 1094 3195 1095 3178C1096 3153 1104 3129 1108 3104C1111 3084 1116 3064 1115 3044C1109 2952 1095 2862 1086 2770C1078 2687 1070 2603 1064 2519C1062 2480 1064 2441 1064 2402C1066 2347 1076 2291 1071 2235C1064 2156 1041 2080 1029 2001C1018 1924 1011 1846 1003 1767C996 1701 987 1634 983 1567C980 1525 973 1481 983 1440C994 1390 1029 1348 1046 1300C1059 1262 1072 1222 1073 1182C1074 1154 1061 1127 1053 1099C1043 1063 1028 1028 1019 992C1014 972 1014 952 1011 932C1009 913 1007 894 1004 875C998 885 989 894 986 905C976 941 971 978 966 1015C958 1071 953 1127 946 1182C938 1244 930 1305 922 1366C914 1433 902 1500 896 1567C894 1591 900 1616 899 1640C898 1668 893 1696 889 1724C885 1751 886 1779 876 1804C872 1812 858 1821 852 1814C838 1797 834 1773 831 1751C826 1718 827 1684 829 1650C831 1620 840 1590 842 1560C849 1485 848 1408 856 1333C861 1282 873 1233 879 1182C886 1127 890 1071 896 1015C900 965 902 915 909 865C914 827 917 787 932 751C939 736 957 728 973 721C996 712 1022 711 1046 706C1077 700 1110 699 1140 686C1158 678 1176 666 1185 648C1193 631 1188 610 1186 591C1186 580 1182 569 1180 558C1170 542 1157 528 1150 511C1140 485 1133 458 1130 430C1125 397 1121 363 1126 330C1131 301 1137 267 1160 247C1180 229 1213 230 1240 230Z'],
  ['d', 'M1180 558C1200 566 1218 584 1240 584C1262 584 1280 566 1300 558'],
  ['d', 'M1253 728C1273 722 1293 713 1314 711C1336 710 1358 716 1380 718'],
  ['d', 'M1227 728C1207 722 1187 713 1166 711C1144 710 1122 716 1100 718'],
  ['d', 'M1451 905C1446 936 1451 971 1436 999C1423 1021 1398 1038 1374 1042C1351 1046 1326 1036 1307 1022C1291 1011 1287 989 1277 972'],
  ['d', 'M1029 905C1034 936 1029 971 1044 999C1057 1021 1082 1038 1106 1042C1129 1046 1154 1036 1173 1022C1189 1011 1193 989 1203 972'],
  ['d', 'M1240 1233C1240 1239 1240 1246 1240 1253'],
  ['d', 'M1440 1480C1410 1501 1382 1525 1350 1544C1326 1558 1299 1568 1273 1580'],
  ['d', 'M1040 1480C1070 1501 1098 1525 1130 1544C1154 1558 1181 1568 1207 1580'],
  ['d', 'M1317 2269C1328 2275 1337 2289 1350 2289C1363 2289 1373 2275 1384 2269'],
  ['d', 'M1163 2269C1152 2275 1143 2289 1130 2289C1117 2289 1107 2275 1096 2269']
];
const CROQ_BIODRO = [
  ['l', 'M727 1725L727 1736 728 1756 727 1769 727 1774 730 1779 734 1782 740 1784 745 1783 750 1781 753 1777 758 1762 771 1738 784 1695 795 1656 798 1639 799 1605 800 1594 819 1518 863 1361 877 1309 888 1256 901 1185 905 1167 916 1133 937 1079 952 1031 957 1025 964 1020 972 1018 981 1020 986 1022 991 1027 994 1032 996 1038 1002 1095 1010 1143 1012 1165 1014 1200 1013 1242 1012 1271 1009 1300 1006 1329 1003 1344 995 1376 976 1438 970 1465 968 1478 968 1500 970 1517 972 1530 972 1535 966 1606 958 1666 954 1696 948 1788 942 1848 934 1909 930 1940 926 2000 921 2124 916 2184 910 2220 912 2330 911 2365 907 2435 906 2470 906 2506 909 2541 920 2647 922 2682 924 2752 928 2822 940 2963 942 2999 944 3058 943 3064 939 3080 914 3174 913 3180 913 3187 915 3193 917 3199 921 3204 926 3209 937 3218 941 3220 948 3222 954 3221 960 3218 971 3208 975 3204 980 3197 985 3182 989 3178 998 3172 1002 3168 1006 3161 1008 3154 1008 3148 1006 3077 1007 3068 1006 3058 1007 2998 1011 2928 1020 2786 1021 2751 1022 2681 1024 2646 1033 2540 1035 2504 1036 2469 1034 2434 1029 2364 1027 2329 1028 2229 1032 2203 1047 2145 1082 2026 1098 1968 1104 1938 1116 1877 1130 1819 1153 1730 1160 1700 1172 1640 1177 1616 1180 1611 1183 1608 1187 1604 1192 1602 1198 1600 1228 1600 1237 1602 1243 1607 1248 1613 1250 1622 1249 1673 1250 1800 1250 1832 1246 1895 1246 1927 1247 1990 1251 2086 1253 2150 1252 2182 1250 2213 1243 2319 1239 2355 1229 2425 1225 2460 1223 2496 1223 2532 1225 2639 1224 2674 1220 2745 1219 2816 1218 2923 1217 2993 1214 3054 1213 3066 1213 3076 1211 3148 1213 3158 1218 3166 1224 3172 1236 3179 1248 3194 1260 3203 1264 3206 1271 3207 1278 3206 1283 3203 1294 3194 1298 3189 1304 3181 1306 3171 1306 3164 1305 3158 1279 3071 1277 3064 1276 3057 1282 2999 1287 2964 1308 2823 1317 2752 1324 2681 1328 2647 1346 2541 1352 2506 1355 2470 1356 2435 1357 2364 1358 2329 1370 2190 1380 2128 1404 2002 1415 1940 1419 1908 1425 1844 1434 1782 1450 1688 1454 1656 1461 1593 1468 1540 1481 1506 1484 1488 1485 1452 1483 1428 1477 1408 1473 1398 1464 1379 1463 1372 1464 1367 1467 1359 1471 1354 1518 1317 1621 1236 1672 1193 1746 1123 1749 1118 1751 1113 1753 1102 1752 1093 1748 1085 1735 1068 1693 1010 1648 952 1573 849 1494 749 1478 731 1468 723 1455 719 1448 718 1440 718 1432 720 1422 724 1413 725 1358 710 1340 704 1326 697 1316 688 1306 677 1293 660 1290 650 1285 594 1284 572 1286 567 1288 562 1302 550 1311 538 1318 523 1326 498 1334 468 1337 442 1340 405 1340 373 1339 343 1335 324 1328 296 1321 278 1312 261 1302 248 1296 242 1290 238 1282 235 1266 231 1240 230 1190 234 1164 238 1148 245 1142 249 1136 254 1131 260 1127 266 1120 282 1117 292 1112 311 1110 330 1108 348 1109 379 1113 410 1123 457 1130 482 1139 504 1147 524 1156 540 1165 552 1174 561 1178 569 1180 575 1180 598 1179 639 1178 644 1176 648 1173 653 1159 666 1146 674 1132 680 1115 683 1049 686 1041 685 1030 677 1021 674 1012 672 1002 672 990 675 979 681 970 690 964 701 921 853 889 984 868 1058 851 1132 818 1259 804 1330 778 1491 769 1544 760 1588 745 1623 741 1635 733 1683 727 1725Z'],
  ['l', 'M1416 1306L1399 1280 1368 1229 1358 1212 1352 1196 1349 1188 1348 1179 1348 1170 1349 1163 1353 1153 1368 1129 1374 1116 1398 1054 1418 1001 1426 974 1436 937 1444 888 1448 882 1454 876 1461 874 1469 874 1477 876 1483 881 1516 919 1590 999 1637 1054 1662 1081 1665 1085 1667 1090 1668 1094 1668 1100 1665 1107 1661 1113 1626 1142 1590 1176 1451 1314 1446 1317 1442 1318 1437 1319 1432 1318 1426 1316 1422 1314 1416 1306Z'],
  ['l', 'M986 830L983 854 982 872 983 912 985 942 991 988 995 1025'],
  ['l', 'M1285 1484L1282 1488 1280 1492 1280 1496 1281 1500 1283 1504 1286 1506 1290 1508 1294 1509 1300 1508 1312 1500 1333 1490 1340 1486 1379 1457 1405 1432 1416 1419 1438 1383 1460 1363'],
  ['l', 'M1443 1322L1414 1349 1407 1357 1378 1379 1369 1387 1344 1417 1308 1453 1292 1476 1285 1484'],
  ['d', 'M1244 737L1278 728 1295 725 1303 724 1311 725 1330 728 1369 736'],
  ['d', 'M1408 969L1402 996 1397 1009 1393 1014 1375 1032 1360 1043 1351 1047 1343 1050 1335 1052 1327 1052 1319 1051 1301 1046 1284 1038 1271 1029 1265 1024 1256 1011 1242 982'],
  ['d', 'M1432 1448L1387 1490 1355 1518 1325 1542 1283 1574'],
  ['d', 'M1211 733L1180 718 1164 711 1156 709 1148 708 1129 707 1089 707'],
  ['d', 'M1002 926L1002 954 1005 968 1008 974 1022 995 1035 1009 1042 1015 1049 1020 1056 1023 1064 1025 1073 1025 1091 1024 1109 1019 1124 1013 1131 1009 1142 999 1162 974'],
  ['d', 'M1023 1513L1078 1539 1118 1556 1154 1569 1204 1586'],
  ['d', 'M1274 2251L1292 2262 1301 2266 1305 2267 1309 2267 1319 2264 1338 2256'],
  ['d', 'M937 2265L956 2274 965 2278 969 2278 973 2277 982 2274 1001 2264']
];


// ---------- pomocnicze ----------
const r1 = (v) => Math.round(v * 10) / 10;
function kolo(cx, cy, r) { return elipsa(cx, cy, r, r); }
function elipsa(cx, cy, rx, ry) {
  const k = 0.5523, a = rx * k, b = ry * k;
  return `M${r1(cx - rx)} ${r1(cy)}C${r1(cx - rx)} ${r1(cy - b)} ${r1(cx - a)} ${r1(cy - ry)} ${r1(cx)} ${r1(cy - ry)}` +
    `C${r1(cx + a)} ${r1(cy - ry)} ${r1(cx + rx)} ${r1(cy - b)} ${r1(cx + rx)} ${r1(cy)}` +
    `C${r1(cx + rx)} ${r1(cy + b)} ${r1(cx + a)} ${r1(cy + ry)} ${r1(cx)} ${r1(cy + ry)}` +
    `C${r1(cx - a)} ${r1(cy + ry)} ${r1(cx - rx)} ${r1(cy + b)} ${r1(cx - rx)} ${r1(cy)}Z`;
}
// odbicie lustrzane ścieżki (tylko polecenia bezwzględne M L C Q Z) względem pionu x = os
function lustro(d, os) {
  return d.replace(/([MLCQZ])([^MLCQZ]*)/g, (m, c, args) => {
    const n = args.trim() ? args.trim().split(/[\s,]+/).map(Number) : [];
    return c + n.map((v, i) => (i % 2 ? v : r1(2 * os - v))).join(' ');
  });
}
function przesun(d, dx, dy) {
  return d.replace(/([MLCQZ])([^MLCQZ]*)/g, (m, c, args) => {
    const n = args.trim() ? args.trim().split(/[\s,]+/).map(Number) : [];
    return c + n.map((v, i) => r1(v + (i % 2 ? dy : dx))).join(' ');
  });
}
// odwraca ścieżkę złożoną z M i C (do budowania zamkniętych kształtów z dwóch krawędzi)
function odwroc(d) {
  const n = d.replace(/[MC]/g, ' ').trim().split(/[\s,]+/).map(Number);
  const p = []; for (let i = 0; i < n.length; i += 2) p.push([n[i], n[i + 1]]);
  p.reverse();
  let o = `M${p[0][0]} ${p[0][1]}`;
  for (let i = 1; i < p.length; i += 3) o += `C${p[i][0]} ${p[i][1]} ${p[i + 1][0]} ${p[i + 1][1]} ${p[i + 2][0]} ${p[i + 2][1]}`;
  return o;
}
const dalej = (d) => d.replace(/^M[^C]*/, ''); // ta sama ścieżka bez punktu startu
// element rysunku: k = rodzaj, d = ścieżka
// l linia, d detal (cieńsza), g pomocnicza (przerywana), s stebnówka, c sylwetka pod spodem (zawsze blada),
// t ton (wypełnienie), t2 ciemniejszy ton, b blask (białe wypełnienie), h kreskowanie przycięte do o.clip,
// o kropka (wypełniona), x napis: d = [x, y, tekst, rozmiar, wyrównanie]
const E = (k, d, o) => Object.assign({ k, d }, o || {});
const L = (d) => E('l', d), D = (d) => E('d', d), G = (d) => E('g', d), T = (d) => E('t', d), T2 = (d) => E('t2', d), B = (d) => E('b', d);
const O = (x, y, r) => E('o', kolo(x, y, r));
const X = (x, y, s, size, anchor) => E('x', [x, y, s, size || 14, anchor || 'middle']);
const croq = (lista, k) => lista.map(([w, d]) => E(k || (w === 'l' ? 'l' : 'd'), d));
const obie = (d, os, k) => [E(k || 'l', d), E(k || 'l', lustro(d, os))];

// ---------- 1. Proporcje ----------
const GL = 334.2, Y0 = 230;
const l1krok1 = [G('M1240 180L1240 3290')];
for (let i = 0; i <= 9; i++) l1krok1.push(D(`M1100 ${r1(Y0 + GL * i)}L1380 ${r1(Y0 + GL * i)}`));
for (let i = 0; i < 9; i++) l1krok1.push(X(1730, r1(Y0 + GL * (i + 0.5) + 28), String(i + 1), 84));
const l1krok2 = [
  D('M970 721L1510 721'), D('M1073 1182L1407 1182'), D('M978 1470L1502 1470'), D('M1195 1613L1285 1613'),
  D('M1072 2248L1190 2248'), D('M1290 2248L1408 2248'), D('M1111 3060L1177 3060'), D('M1303 3060L1369 3060'),
  O(970, 721, 14), O(1510, 721, 14), O(1073, 1182, 14), O(1407, 1182, 14), O(978, 1470, 14), O(1502, 1470, 14), O(1240, 1613, 14),
  X(810, 745, 'ramiona', 62, 'end'), X(810, 1206, 'talia', 62, 'end'), X(810, 1494, 'biodra', 62, 'end'),
  X(810, 1637, 'krok', 62, 'end'), X(810, 2272, 'kolana', 62, 'end'), X(810, 3084, 'kostki', 62, 'end'),
];
const l1bryly = [
  G(elipsa(1240, 395, 108, 165)),
  ...obie('M1192 560L1194 700', 1240, 'g'),
  G('M970 721L1510 721L1407 1182L1073 1182Z'),
  G('M1073 1182L1407 1182L1502 1470L1240 1613L978 1470Z'),
  ...obie('M990 1480L1078 2200', 1240, 'g'), ...obie('M1236 1625L1188 2200', 1240, 'g'),
  ...obie(kolo(1131, 2248, 56), 1240, 'g'),
  ...obie('M1076 2300L1112 3030', 1240, 'g'), ...obie('M1186 2300L1174 3030', 1240, 'g'),
  ...obie(kolo(1143, 3062, 32), 1240, 'g'),
  ...obie('M1114 3090L1104 3230L1178 3236L1170 3092', 1240, 'g'),
  ...obie(kolo(942, 772, 50), 1240, 'g'),
  ...obie('M902 800L886 1160', 1240, 'g'), ...obie('M982 822L948 1160', 1240, 'g'),
  ...obie(kolo(915, 1190, 34), 1240, 'g'),
  ...obie('M884 1222L840 1590', 1240, 'g'), ...obie('M946 1222L898 1590', 1240, 'g'),
  ...obie(kolo(867, 1612, 26), 1240, 'g'),
  ...obie('M842 1636L846 1784L872 1812L898 1640', 1240, 'g'),
];
// poza z biodrem: linia równowagi, ramiona, biodra (z siatki w 7-pozy)
const l1poza = [
  G('M1236 652L1236 3262'),
  L('M900 707L1580 779'), L('M920 1530L1560 1428'),
  G('M1236 652L1199 1009L1182 1140L1180 1172L1182 1197L1185 1224L1199 1299L1241 1567'),
  O(1236, 652, 16), L(kolo(1250, 3205, 62)),
  D(elipsa(1225, 395, 106, 164)), D('M1470 1470L1300 2250L1250 3150'), D('M1000 1520L975 2260L955 3150'),
  X(1236, 3330, 'linia równowagi', 64), X(1590, 760, 'ramiona', 60, 'start'), X(1575, 1420, 'biodra', 60, 'start'),
];

const L1 = {
  id: 'proporcje', tytul: 'Proporcje 9 głów i linia równowagi', krotko: 'Siatka 9 głów, bryły, pion w pozie.',
  wstep: 'Sylwetka modowa ma 9 długości głowy. Dodatkowa długość idzie głównie w nogi, tułów zostaje prawie realistyczny. Linia równowagi pilnuje, żeby postać na rysunku stała, a nie się przewracała.',
  ar: '1 / 2',
  kroki: [
    { scena: { vb: '640 170 1180 3200' }, t: 'Podziel wysokość na 9', o: 'Narysuj pionową oś i podziel ją na 9 równych odcinków. Jeden odcinek to długość głowy od czubka do brody. Stopy kończą się na dolnej kresce.', el: l1krok1 },
    { t: 'Zaznacz punkty orientacyjne', o: 'Ramiona ok. 1,5 głowy od góry, talia tuż nad 3, biodra ok. 3,7, krok na 4, kolana na 6, kostki ok. 8,5. Ramiona i biodra mają szerokość ok. 1,5 długości głowy, talia ok. jednej.', el: l1krok2 },
    { t: 'Zbuduj bryły', o: 'Głowa to owal, klatka piersiowa to trapez zwężający się do talii, miednica to odwrócony trapez. Łokieć wypada na wysokości talii, nadgarstek na wysokości kroku. Stawy zaznacz kółkami.', el: l1bryly },
    { t: 'Obrysuj ciało', o: 'Połącz bryły jedną płynną linią. Szyja wyrasta z linii ramion, talia jest najwęższym miejscem tułowia, uda zwężają się łagodnie do kolan, łydki do kostek.', el: croq(CROQ_PRZOD) },
    { scena: { vb: '600 170 1320 3240' }, t: 'Linia równowagi w pozie', o: 'Poprowadź pion z dołka szyjnego do ziemi. Musi trafić w stopę, na której stoi postać. Linie ramion i bioder pochylają się w przeciwne strony: biodro jest wyżej po stronie nogi podporowej, ramię po tej stronie niżej.', el: l1poza },
    { t: 'Obrysuj pozę', o: 'Noga podporowa idzie od wysokiego biodra skośnie do linii równowagi i jest prosta. Druga noga jest luźna, może być ugięta lub odstawiona. Na koniec sprawdź jeszcze raz pion z dołka szyjnego.', el: croq(CROQ_BIODRO) },
  ],
  cwiczenie: 'Na arkuszu są dwie siatki 9 głów i siatka pozy. Pierwszą sylwetkę obrysuj po bladych bryłach, drugą narysuj tylko z siatki w 4 minuty. Na trzeciej narysuj pozę z biodrem w kolejności: pion, ramiona, biodra, dopiero na końcu ciało. Powtórz całość na czystej kopii arkusza.',
  czas: '15 minut',
};

// ---------- generator fałd rurowych ----------
// dol: punkty dołu (pierwszy i ostatni to boki ubrania), gora: początki linii dolin (dol.length - 2 punktów)
const WZOR = [1, 0.72, 1.18, 0.86, 1.06, 0.68, 1.22, 0.9, 1.1];
function rurki(gora, dol, o) {
  o = Object.assign({ gl: 14, cien: 8, zak: 6, luk: 6, blask: 0.32 }, o);
  const krzywe = [], linie = [], cienie = [], blaski = [], haczyki = [];
  for (let i = 0; i < gora.length; i++) {
    const a = gora[i], b = dol[i + 1], bow = o.luk * (i % 2 ? 1 : -1) * WZOR[i % WZOR.length];
    const c1 = [a[0] + (b[0] - a[0]) * 0.3 + bow, a[1] + (b[1] - a[1]) * 0.35];
    const c2 = [a[0] + (b[0] - a[0]) * 0.78 + bow * 0.4, a[1] + (b[1] - a[1]) * 0.72];
    const end = [b[0], b[1] - o.zak];
    krzywe.push([a, c1, c2, end]);
    linie.push(`M${r1(a[0])} ${r1(a[1])}C${r1(c1[0])} ${r1(c1[1])} ${r1(c2[0])} ${r1(c2[1])} ${r1(end[0])} ${r1(end[1])}`);
    const w = o.cien * WZOR[(i + 2) % WZOR.length];
    cienie.push(`M${r1(a[0])} ${r1(a[1])}C${r1(c1[0])} ${r1(c1[1])} ${r1(c2[0])} ${r1(c2[1])} ${r1(end[0])} ${r1(end[1])}` +
      `L${r1(end[0] + w)} ${r1(end[1] + o.zak * 0.6)}C${r1(c2[0] + w * 0.85)} ${r1(c2[1])} ${r1(c1[0] + w * 0.4)} ${r1(c1[1])} ${r1(a[0] + 0.5)} ${r1(a[1])}Z`);
  }
  // blaski: soczewki po jasnej (lewej) stronie każdej rurki
  for (let i = 0; i < gora.length; i++) {
    const [a, c1, c2, e] = krzywe[i];
    const lewy = i ? krzywe[i - 1][3][0] : dol[0][0];
    const dx = -(e[0] - lewy) * o.blask, wb = Math.max(2, (e[0] - lewy) * 0.09);
    const p = (q, f) => [q[0] + dx * f, q[1]];
    const A = p([a[0] + (e[0] - a[0]) * 0.12, a[1] + (e[1] - a[1]) * 0.12], 0.4), C1 = p(c1, 0.7), C2 = p(c2, 1), Z = p([e[0], e[1] - 10], 1);
    blaski.push(`M${r1(A[0])} ${r1(A[1])}C${r1(C1[0] - wb)} ${r1(C1[1])} ${r1(C2[0] - wb)} ${r1(C2[1])} ${r1(Z[0])} ${r1(Z[1])}C${r1(C2[0] + wb * 0.3)} ${r1(C2[1])} ${r1(C1[0] + wb * 0.3)} ${r1(C1[1])} ${r1(A[0])} ${r1(A[1])}Z`);
  }
  // dół: łuk przodu każdej rurki, w dolinie łuk chowa się w górę
  let brzeg = '', ciagly = '';
  const n = dol.length;
  for (let i = 0; i < n - 1; i++) {
    const a = dol[i], b = dol[i + 1];
    const g = o.gl * WZOR[(i + 4) % WZOR.length];
    const s = i === 0 ? a : [a[0] + 1.5, a[1] + 1];
    const k = i === n - 2 ? b : [b[0], b[1] - o.zak];
    const sz = k[0] - s[0];
    const cx = s[0] + sz * 0.52, cy = Math.max(s[1], k[1]) + g;
    brzeg += `M${r1(s[0])} ${r1(s[1])}C${r1(s[0] + sz * 0.02)} ${r1(s[1] + g * 0.7)} ${r1(cx - sz * 0.3)} ${r1(cy)} ${r1(cx)} ${r1(cy)}` +
      `C${r1(cx + sz * 0.32)} ${r1(cy)} ${r1(k[0] + sz * 0.02)} ${r1(k[1] + g * 0.75)} ${r1(k[0])} ${r1(k[1])}`;
    ciagly += (i ? `L${r1(s[0])} ${r1(s[1])}` : '') + `C${r1(s[0] + sz * 0.02)} ${r1(s[1] + g * 0.7)} ${r1(cx - sz * 0.3)} ${r1(cy)} ${r1(cx)} ${r1(cy)}` +
      `C${r1(cx + sz * 0.32)} ${r1(cy)} ${r1(k[0] + sz * 0.02)} ${r1(k[1] + g * 0.75)} ${r1(k[0])} ${r1(k[1])}`;
    if (i < n - 2) haczyki.push(`M${r1(k[0])} ${r1(k[1])}C${r1(k[0] + sz * 0.05)} ${r1(k[1] - 4)} ${r1(k[0] + 6)} ${r1(k[1] - 5)} ${r1(k[0] + 8)} ${r1(k[1] - 1)}`);
  }
  return { linie, cienie, blaski, brzeg, haczyki, ciagly };
}
const naElipsie = (x0, x1, y0, gl) => (x) => { const c = (x0 + x1) / 2, r = (x1 - x0) / 2, t = (x - c) / r; return y0 + gl * Math.sqrt(Math.max(0, 1 - t * t)); };

// ---------- 2. Twarz ----------
const glowaPrzod = 'M150 50C212 50 248 100 248 170C248 214 240 246 224 276C208 304 180 330 150 332C120 330 92 304 76 276C60 246 52 214 52 170C52 100 88 50 150 50Z';
const okoL = [
  L('M131 190C120 179 100 179 90 190C88 191.5 86 191 83 188'),
  D('M93 196C103 201.5 118 201.5 127 195'),
  T2('M102.6 186C101 193 104.5 199.4 110.5 199.7C116.5 199.4 120 193 118.4 186C113 183.4 108 183.4 102.6 186Z'),
  E('b', kolo(113.2, 189, 1.7)),
  D('M93 183C103 175 118 174 127 180'),
  T2('M83 174C96 163 116 161 134 167L133 170C117 166 99 168 85 177Z'),
];
const okoP = okoL.map((e) => E(e.k, lustro(e.d, 150)));
const usta = (cx, l, p, y) => [ // kąciki: cx - l, cx + p
  L(`M${cx - l} ${y}C${cx - l * 0.55} ${y - 4} ${cx - l * 0.25} ${y - 1} ${cx} ${y}C${cx + p * 0.25} ${y - 1} ${cx + p * 0.55} ${y - 4} ${cx + p} ${y}`),
  D(`M${cx - l * 0.82} ${y - 2}C${cx - l * 0.5} ${y - 10} ${cx - l * 0.2} ${y - 14} ${cx - 3} ${y - 10}C${cx - 1} ${y - 8} ${cx + 1} ${y - 8} ${cx + 3} ${y - 10}C${cx + p * 0.2} ${y - 14} ${cx + p * 0.5} ${y - 10} ${cx + p * 0.82} ${y - 2}`),
  T(`M${cx - l} ${y}C${cx - l * 0.55} ${y - 4} ${cx - l * 0.25} ${y - 1} ${cx} ${y}C${cx + p * 0.25} ${y - 1} ${cx + p * 0.55} ${y - 4} ${cx + p} ${y}C${cx + p * 0.6} ${y - 3} ${cx + p * 0.5} ${y - 10} ${cx + p * 0.2} ${y - 14}C${cx + 3} ${y - 10} ${cx - 3} ${y - 10} ${cx - l * 0.2} ${y - 14}C${cx - l * 0.5} ${y - 10} ${cx - l * 0.6} ${y - 3} ${cx - l} ${y}Z`),
  D(`M${cx - l * 0.75} ${y + 4}C${cx - l * 0.45} ${y + 16} ${cx + p * 0.45} ${y + 16} ${cx + p * 0.75} ${y + 4}`),
];
const uchoL = 'M52 182C42 176 36 192 38 212C40 236 46 254 58 258';
const twarzPrzodNos = [D('M139 252C134 257 136 264 142 263'), D(lustro('M139 252C134 257 136 264 142 263', 150)), D('M144 266C148 268 152 268 156 266'), D('M157 202C156 224 158 242 161 252')];
const twarzPrzodUsta = [...usta(150, 34, 34, 286), D('M142 312C147 315 153 315 158 312')];
const twarzPrzodUszy = [L(uchoL), L(lustro(uchoL, 150)), D('M47 196C44 208 46 226 52 238'), D(lustro('M47 196C44 208 46 226 52 238', 150))];
const twarzPrzodSzyja = [L('M110 314C114 340 114 370 108 400'), L(lustro('M110 314C114 340 114 370 108 400', 150))];
const twarzPrzodRysy = [...twarzPrzodNos, ...twarzPrzodUsta, ...twarzPrzodUszy, ...twarzPrzodSzyja];
const glowa34 = [
  L('M150 50C210 50 250 96 250 160C250 176 247 186 244 194C246 206 250 214 250 226C250 246 240 262 236 276C230 298 214 318 196 328C186 334 176 336 168 334'),
  L('M168 334C140 324 116 302 100 270C98 266 97 262 98 258'),
  L('M150 50C96 50 50 94 46 156C42 210 56 256 70 284'),
];
const os34 = [
  G('M186 54C206 108 208 172 202 226C198 268 194 300 184 334'),
  G('M46 186C110 198 190 200 247 188'), G('M64 262C120 274 190 274 238 262'), G('M84 288C130 298 180 298 228 288'),
  G('M88 182L88 260'),
];
const rysy34 = [
  L('M180 189C170 179 148 178 134 190C132 191.5 130 191 127 188'), D('M137 196C148 201.5 163 201.5 176 195'),
  T2('M148 186C146.5 193 150 199.4 156 199.7C162 199.4 165.5 193 164 186C158.6 183.4 153.6 183.4 148 186Z'), E('b', kolo(158.6, 189, 1.7)),
  D('M137 183C147 175 165 174 176 180'),
  T2('M126 175C140 163 162 161 182 166L181 169C163 165 143 167 128 178Z'),
  L('M214 191C219 184 230 182 238 187'), D('M216 195C222 199 230 199 236 192'),
  T2('M224 186C223 191 225 197 229 197C233 196 235 191 234 186C231 184.5 227 184.5 224 186Z'),
  T2('M208 167C218 162 230 161 242 165L241 168C230 165 219 166 209 170Z'),
  L('M197 194C204 216 214 238 226 253C230 260 225 267 216 265'), D('M196 259C191 263 194 269 202 268'), D('M206 268C210 270 213 270 216 268'),
  ...usta(200, 38, 22, 287),
  L('M90 188C80 184 76 198 78 214C80 236 86 252 98 258'), D('M88 198C84 210 86 226 92 238'),
  L('M70 284C76 320 76 360 68 400'), L('M134 309C142 340 150 370 158 400'),
];
const L2 = {
  id: 'twarz', tytul: 'Twarz en face i 3/4', krotko: 'Uproszczona, modowa twarz z linii pomocniczych.',
  wstep: 'Twarz w ilustracji modowej jest uproszczona: liczą się oczy, kształt ust i linia szczęki. Rysuj ją z kilku linii pomocniczych, a nie z detali.',
  ar: '3 / 4',
  kroki: [
    { scena: { vb: '0 30 300 400' }, t: 'Owal i osie', o: 'Narysuj jajo węższym końcem w dół. Pionowa oś dzieli twarz na pół. Oczy leżą na poziomej linii w połowie wysokości głowy, nie wyżej.', el: [L(glowaPrzod), G('M150 40L150 346'), G('M36 191L264 191')] },
    { t: 'Linie pomocnicze', o: 'Linia włosów, brwi, podstawa nosa i broda dzielą twarz na trzy podobne części. Usta leżą ok. jednej trzeciej drogi od nosa do brody. Linię oczu podziel na 5 szerokości oka: między oczami mieści się jedno oko.', el: [G('M74 112L226 112'), G('M60 177L240 177'), G('M80 261L220 261'), G('M100 285L200 285'), ...[52, 91.2, 130.4, 169.6, 208.8, 248].map((x) => D(`M${x} 185L${x} 197`))] },
    { t: 'Oczy i brwi', o: 'Górna powieka jest mocniejsza i bardziej łukowata niż dolna, tęczówkę częściowo zasłania powieka. Brew zaczyna się nad wewnętrznym kącikiem oka i zwęża ku końcowi.', el: [...okoL, ...okoP] },
    { t: 'Nos, usta, uszy, szyja', o: 'Nos to skrzydełka, czubek i krótka kreska z boku. Kąciki ust wypadają mniej więcej pod źrenicami albo trochę bliżej środka. Uszy leżą między linią brwi a podstawą nosa. Szyja zaczyna się pod uszami, nie przy brodzie.', el: twarzPrzodRysy },
    { scena: { vb: '0 30 300 400' }, t: '3/4: przesunięta oś', o: 'Przy obrocie oś środkowa przesuwa się w stronę dalszego policzka i wygina po kształcie głowy. Linie oczu, nosa i ust też się wyginają. Ucho przesuwa się do tyłu, za środek głowy.', el: [...glowa34, ...os34] },
    { t: '3/4: rysy', o: 'Dalsze oko jest węższe, dalsza połowa ust krótsza. Nos wychodzi poza oś w stronę dalszego policzka. Po dalszej stronie kontur załamuje się przy brwi i kości policzkowej.', el: rysy34 },
  ],
  cwiczenie: 'Arkusz ma 6 owali en face i 6 w 3/4 z liniami pomocniczymi. Narysuj na każdym twarz, po 90 sekund. Potem wybierz najlepszą z każdego rzędu i dorysuj jej szyję, ramiona i fryzurę.',
  czas: '20 minut',
};

// ---------- 3. Włosy ----------
const twarzBaza = [
  E('c', glowaPrzod), ...[...okoL, ...okoP, ...twarzPrzodNos, ...twarzPrzodUsta, ...twarzPrzodSzyja].filter((e) => e.k === 'l' || e.k === 'd').map((e) => E('c', e.d)),
];
const WL = {
  zewL: 'M118 42C78 44 48 80 46 136C44 178 54 206 46 240C38 272 30 300 40 330C48 356 40 378 30 396',
  zewP: 'M118 42C186 34 248 70 254 136C258 176 248 204 256 236C264 268 274 300 264 332C256 358 266 380 280 396',
  wewL: 'M117 47C96 68 82 98 76 130C70 164 76 196 70 228C64 260 58 290 66 320C72 344 66 370 56 390',
  wewP: 'M119 47C156 58 196 84 214 118C230 148 226 182 232 214C238 246 244 276 236 308C230 336 238 364 250 390',
  pasL: 'M112 48C84 70 64 104 60 140C56 176 64 204 58 236C52 266 46 296 52 326C58 352 52 374 42 392',
  pasP: 'M126 45C176 52 222 82 236 122C246 150 240 186 246 216C252 248 260 280 252 312C246 340 252 366 264 392',
};
const wlosKsztalt = WL.zewL + 'L56 390' + dalej(odwroc(WL.wewL)) + 'L119 47' + dalej(WL.wewP) + 'L280 396' + dalej(odwroc(WL.zewP)) + 'Z';
const wlosMasa = [L(WL.zewL), L(WL.zewP), L(WL.wewL), L(WL.wewP), L('M30 396C40 394 48 394 56 390'), L('M250 390C260 394 270 396 280 396')];
const L3 = {
  id: 'wlosy', tytul: 'Włosy: masy, nie kreski', krotko: 'Kształt fryzury, pasma, światło.',
  wstep: 'Włosy rysuje się jako kilka dużych mas, a nie setki kresek. Najpierw kształt całej fryzury, potem pasma, na końcu kilka pojedynczych kosmyków.',
  ar: '3 / 4',
  kroki: [
    { scena: { vb: '0 20 300 400', baza: twarzBaza }, t: 'Objętość nad czaszką', o: 'Włosy leżą na czaszce, więc ich kontur jest wyżej i szerzej niż głowa. Zaznacz linię włosów na czole i punkt przedziałka. Od niego zaczyna się każde pasmo.', el: [G('M40 176C38 90 84 36 150 36C216 36 262 90 260 176'), G('M70 150C78 112 104 96 130 96C160 96 204 108 232 150'), O(118, 42, 4)] },
    { t: 'Duża masa', o: 'Narysuj obrys całej fryzury kilkoma długimi liniami: zewnętrzny kontur i krawędzie przy twarzy. Sprawdź, czy fryzura czyta się jako kształt, zanim dodasz cokolwiek w środku.', el: [E('w', wlosKsztalt), ...wlosMasa] },
    { t: 'Pasma', o: 'Podziel masę na kilka dużych pasm, które wychodzą z przedziałka. Prowadź je po kształcie głowy, a niżej falą w dół, zgodnie z grawitacją.', el: [L(WL.pasL), L(WL.pasP), L('M136 44C196 44 238 86 246 140')] },
    { t: 'Mniejsze pasma i końce', o: 'W dużych pasmach dodaj kilka krótszych, cieńszych linii, które urywają się w środku. Na końcach zostaw dwa, trzy wolne kosmyki. Mniej znaczy lepiej.', el: [D('M150 54C182 66 206 86 220 110'), D('M98 58C80 80 70 104 68 128'), D('M66 250C60 280 58 300 62 322'), D('M246 236C254 262 258 290 252 316'), D('M44 368C40 380 34 388 22 392'), D('M258 366C262 380 270 390 286 392'), D('M232 330C234 350 240 370 250 384')] },
    { t: 'Światło i cień', o: 'Cień połóż płaską plamą: przy twarzy, pod pasmami i przy szyi. Pas światła biegnie w poprzek fryzury tam, gdzie włosy zakręcają po czaszce. Tam nie maluj nic.', el: [T2(WL.wewL + 'L42 392' + dalej(odwroc(WL.pasL)) + 'Z'), T2(WL.wewP + 'L264 392' + dalej(odwroc(WL.pasP)) + 'Z'), T(WL.zewL + 'L42 392' + dalej(odwroc(WL.pasL)) + 'Z'), T('M136 44C196 44 238 86 246 140C250 170 250 200 256 236C264 268 274 300 264 332C256 358 266 380 280 396L264 392C252 366 246 340 252 312C260 280 252 248 246 216C240 186 246 150 236 122C222 82 176 52 136 44Z')] },
  ],
  cwiczenie: 'Na arkuszu jest 6 głów z linią włosów i przedziałkiem. Narysuj 6 fryzur: kok, bob, długie proste, fale, kucyk i krótkie. Każdą w trzech krokach: masa, pasma, cień. Na jedną fryzurę masz 3 minuty.',
  czas: '20 minut',
};

// ---------- 4. Dłonie ----------
const dlonKontur = [
  'M118 0C118 16 118 30 118 40C116 64 112 92 106 120C98 146 96 172 102 192C106 204 116 210 124 204',
  'M170 0C170 16 170 30 170 40C176 82 186 130 192 168C196 196 196 222 190 246C186 258 176 262 172 252',
  'M176 246C178 264 172 284 164 290C158 294 152 290 152 282',
  'M152 282C152 294 150 304 142 306C134 306 130 298 130 288',
  'M130 288C128 292 122 294 118 288C112 276 108 250 108 222C108 206 110 192 112 180',
];
const L4 = {
  id: 'dlonie', tytul: 'Dłonie z prostych kształtów', krotko: 'Rękawiczka, łuk kostek, smukłe palce.',
  wstep: 'Dłoń w ilustracji modowej jest smukła i spokojna. Zamiast pięciu osobnych palców rysuj najpierw kształt rękawiczki. Palce dzielisz dopiero na końcu.',
  ar: '3 / 4',
  kroki: [
    { scena: { vb: '20 0 280 340' }, t: 'Proporcje', o: 'Dłoń od nadgarstka do czubka środkowego palca jest mniej więcej tak długa jak twarz. Śródręcze jest prawie tak długie jak środkowy palec, więc palce to ok. połowa dłoni.', el: [G('M118 40L170 40L192 168L106 172Z'), G('M106 172L192 168L176 300L124 304Z'), D('M218 40L218 170'), D('M218 176L218 306'), D('M212 40L224 40'), D('M212 170L224 170'), D('M212 176L224 176'), D('M212 306L224 306'), X(230, 110, 'śródręcze', 12, 'start'), X(230, 246, 'palce', 12, 'start')] },
    { t: 'Rękawiczka', o: 'Narysuj śródręcze i palce jako jeden kształt z zaokrąglonym końcem. Kciuk to osobny klin, który wychodzi z boku nadgarstka, a nie ze środka dłoni.', el: [G('M118 40C112 90 106 130 106 170C104 220 112 270 130 296C142 310 160 308 172 290C188 266 196 220 192 168C188 120 178 80 170 40'), G('M116 66C106 96 96 140 98 176C100 196 110 208 122 204C126 190 122 160 116 140')] },
    { t: 'Łuk kostek i podział', o: 'Kostki leżą na łuku, środkowy palec jest najdłuższy, a mały kończy się mniej więcej na wysokości ostatniego stawu serdecznego. Palce zbiegają się lekko do siebie.', el: [G('M106 172C130 184 168 184 192 168'), G('M110 236C134 248 166 246 190 228'), D('M134 192C134 222 132 256 130 288'), D('M156 190C156 220 154 252 152 282'), D('M176 184C178 206 178 228 176 246')] },
    { t: 'Czysty kontur', o: 'Obrysuj palce lekko zwężające się ku końcom i zebrane razem. Paznokcie zaznacz krótką kreską albo pomiń. Nie rysuj każdej kostki, wystarczy łagodny łuk.', el: [...dlonKontur.map(L), D('M134 194C134 224 132 258 130 288'), D('M156 192C156 222 154 254 152 282'), D('M176 186C178 208 178 230 176 246'), D('M124 204C124 186 120 166 116 150'), D('M104 152C108 156 112 158 116 158')] },
    { scena: { vb: '20 0 280 340' }, t: 'Dłoń z boku', o: 'Z boku dłoń to wąski klin: grzbiet prawie prosty, palce lekko zgięte i zebrane razem, kciuk z przodu. Tak wygląda dłoń opuszczona wzdłuż ciała.', el: [G('M126 70L172 70L190 216L156 296L120 160Z'), L('M168 0C170 30 172 50 172 70C178 120 186 170 188 210C190 240 184 268 172 288C166 298 158 300 154 292'), L('M128 0C128 30 128 50 126 70C120 100 118 130 122 160C126 180 136 196 146 206C154 214 158 230 156 250C154 266 150 280 154 292'), L('M122 112C114 140 116 172 128 192C134 202 142 206 146 200'), D('M186 214C176 232 166 254 160 272'), D('M150 286C152 292 156 294 160 290')] },
  ],
  cwiczenie: 'Na arkuszu jest 9 rękawiczek w różnych ułożeniach. Zamień każdą w dłoń, 90 sekund na jedną. Potem narysuj z natury swoją lewą dłoń w trzech pozach: opuszczona, na biodrze i trzymająca torebkę.',
  czas: '15 minut',
};

// ---------- 5. Stopy i buty ----------
const stopaPlaska = 'M98 210C96 230 92 248 90 258C88 268 94 272 104 270C150 272 220 272 276 272C286 272 290 264 282 258C266 250 240 246 212 238C186 230 168 218 158 200';
const L5 = {
  id: 'stopy', tytul: 'Stopy i buty na obcasie', krotko: 'Klin stopy, uniesiona pięta, czółenko.',
  wstep: 'Stopa jest mniej więcej tak długa jak głowa. W bucie na obcasie pięta idzie w górę, a stopa obraca się wokół poduszki pod palcami.',
  ar: '4 / 3',
  kroki: [
    { scena: { vb: '20 0 340 300', baza: [E('c', 'M30 272L360 272')] }, t: 'Stopa jako klin', o: 'Z boku stopa to trójkąt: pięta, kostka i czubek palców. Długość stopy odmierz długością głowy. Kostka leży nad tylną częścią stopy.', el: [G('M90 272L282 272L150 196Z'), L('M92 0C88 70 94 150 98 210'), L('M162 0C164 70 158 150 158 200'), L(stopaPlaska), D('M118 214C124 208 132 210 134 218'), O(225, 272, 4), X(225, 292, 'poduszka', 12)] },
    { scena: { vb: '20 0 340 300', baza: [E('c', 'M30 272L360 272'), E('c', 'M90 272L282 272L150 196Z')] }, t: 'Unieś piętę', o: 'Im wyższy obcas, tym wyżej pięta, a stopa obraca się wokół poduszki pod palcami. Palce zostają płasko, podbicie staje się strome i prawie przedłuża linię goleni.', el: [G('M111 200L225 272L282 272L168 173Z'), O(225, 272, 4), D('M111 200L111 272'), D('M104 200L118 200'), D('M104 272L118 272'), X(98, 242, '8–10 cm', 12, 'end')] },
    { t: 'Kontur stopy', o: 'Obrysuj piętę, łuk podeszwy i grzbiet stopy. Łuk pod stopą jest stromy, palce leżą płasko. Kostkę zaznacz lekką wypukłością, nie kółkiem.', el: [L('M138 0C134 60 140 110 142 150C138 166 124 172 120 186C118 194 120 200 128 200C154 214 196 250 225 268C244 274 268 274 282 270C288 266 284 258 274 256C258 252 244 246 232 236C214 220 200 192 194 160C196 110 198 60 196 0'), D('M160 170C166 164 174 166 176 174')] },
    { t: 'But', o: 'Podeszwa biegnie pod stopą od pięty do czubka, który w czółenku jest dłuższy i węższy niż palce. Szpilka stoi pod środkiem pięty. Krawędź buta przecina podbicie ukośnie.', el: [L('M118 200C152 216 196 252 226 270C252 276 290 276 306 270C300 258 282 248 262 240C252 236 242 232 234 228'), L('M234 228C210 214 172 192 144 172C138 182 126 192 118 200'), L('M120 202C124 228 128 252 128 272L135 272C135 250 137 226 140 208'), D('M125 272L138 272'), T('M118 200C152 216 196 252 226 270C252 276 290 276 306 270C300 266 290 268 262 268C232 262 190 236 150 208C138 204 128 202 118 200Z')] },
    { scena: { vb: '20 0 340 300' }, t: 'Widok z przodu', o: 'Z przodu stopa w obcasie jest mocno skrócona: wydłużony klin zwężający się do czubka buta. Kostka wewnętrzna jest wyżej niż zewnętrzna. Obcas chowa się za stopą.', el: [L('M166 0C162 60 162 110 168 148C170 156 166 164 168 172'), L('M232 0C236 60 236 100 230 124C236 132 236 144 230 152'), D('M230 128C238 134 238 146 230 152'), D('M170 148C162 156 162 168 170 174'), L('M168 172C170 190 172 204 174 214'), L('M230 152C230 176 228 194 226 208'), L('M174 214C178 244 186 270 196 290C200 294 204 294 208 290C218 270 224 244 226 208'), L('M174 214C190 230 212 228 226 208'), E('t2', elipsa(202, 294, 22, 4)), X(244, 140, 'wyżej', 12, 'start'), X(154, 170, 'niżej', 12, 'end')] },
  ],
  cwiczenie: 'Na arkuszu są linie ziemi z zaznaczoną wysokością pięty dla obcasów 0, 5 i 10 cm. Narysuj tę samą stopę trzy razy, potem ubierz ją w czółenko, sandał na słupku i botek.',
  czas: '15 minut',
};

// ---------- 6. Fałdy ----------
const reka = [
  E('c', 'M88 0C88 80 90 160 96 214C100 246 118 262 140 258C180 246 230 222 266 198'),
  E('c', 'M150 0C152 80 152 150 150 196C160 206 176 206 196 196C220 186 244 176 258 166'),
  E('c', 'M258 166C272 158 290 158 300 166'), E('c', 'M266 198C280 200 294 194 300 186'),
];
const rekaw = 'M70 0C68 90 70 170 78 226C86 270 112 292 146 286C184 280 220 262 246 240L244 168C226 184 210 190 196 194C186 198 174 196 166 182C172 130 172 70 168 0Z';
const L6 = {
  id: 'faldy', tytul: 'Fałdy tkaniny', krotko: 'Punkty napięcia i 7 typów fałd.',
  wstep: 'Fałda powstaje tam, gdzie tkanina jest podparta, ściśnięta albo wisi. Najpierw znajdź punkty napięcia, potem rysuj fałdy, które od nich wychodzą. Pod krokami jest atlas 7 typów fałd i miejsca, gdzie zobaczysz je na ubraniu.',
  ar: '1 / 1',
  kroki: [
    { scena: { vb: '10 0 300 310', baza: reka }, t: 'Punkty napięcia', o: 'Zaznacz miejsca, w których tkanina jest trzymana lub ściskana: góra ramienia, wewnętrzna strona zgiętego łokcia, mankiet. Na zewnętrznym łokciu tkanina jest naciągnięta. Bez punktu napięcia nie ma fałdy.', el: [L(kolo(120, 8, 7)), L(kolo(166, 182, 7)), L(kolo(256, 190, 7)), L(kolo(84, 268, 7))] },
    { t: 'Kształt rękawa', o: 'Rękaw jest luźniejszy niż ręka. Tam, gdzie tkanina dotyka ciała, kontur przylega. Tam, gdzie nic jej nie podtrzymuje, odstaje i opada.', el: [E('w', rekaw), L('M70 0C68 90 70 170 78 226C86 270 112 292 146 286C184 280 220 262 246 240'), L('M168 0C172 70 172 130 166 182C174 196 186 198 196 194C210 190 226 184 244 168'), L('M244 168C250 166 258 162 264 160L276 204C268 208 262 212 256 216L246 240')] },
    { t: 'Linie napięcia', o: 'Poprowadź lekkie linie od punktów napięcia: od zgięcia łokcia promieniście na zewnątrz, od mankietu w stronę łokcia. Po tych liniach pobiegną fałdy.', el: [G('M166 182L76 158'), G('M166 182L74 214'), G('M166 182L92 272'), G('M168 188L150 286'), G('M172 190L206 270'), G('M250 178L232 248'), G('M250 178L214 260')] },
    { t: 'Krawędzie fałd', o: 'Rysuj fałdy wzdłuż linii napięcia: wychodzą z punktu i wygasają. Po wewnętrznej stronie łokcia tkanina zakłada się w oczko. Fałda, która chowa się za inną, kończy się literą Y. Kontur rękawa ma w tych miejscach wcięcia.', el: [L('M166 182C148 190 132 204 124 220C120 230 126 236 134 232'), D('M134 232C140 226 142 216 140 206'), L('M164 178C140 166 110 160 82 162'), D('M112 162C102 156 92 150 80 150'), L('M126 232C116 250 104 262 92 270'), L('M178 196C180 216 172 240 158 272'), D('M198 192C206 214 208 238 202 262'), L('M238 176C228 196 228 220 238 244'), D('M226 186C218 206 218 228 226 252'), D('M72 158C76 160 80 161 82 162'), D('M80 266C84 268 88 270 92 270'), D('M100 22C98 60 96 100 94 128'), D('M146 20C148 52 146 84 142 108')] },
    { t: 'Cień w zagłębieniach', o: 'Najciemniej jest w dolinach między fałdami i pod fałdą, która nachodzi na sąsiednią. Grzbiety zostaw jasne.', el: [T2('M140 206C142 216 140 226 134 232C128 236 120 230 124 220C130 214 136 210 140 206Z'), T2('M164 182C140 172 110 166 82 166C104 176 136 186 160 188Z'), T('M178 196C180 216 172 240 158 272L172 272C184 240 190 214 186 194Z'), T2('M238 176C228 196 228 220 238 244L244 238C236 218 236 198 242 174Z'), T('M120 236C110 252 100 264 90 272C110 280 130 284 146 284C134 268 126 252 124 236Z'), T('M244 168L264 160L276 204L256 216Z')] },
  ],
  cwiczenie: 'Na arkuszu jest 8 pól z podporami: drążek, rura, dwa punkty, jeden punkt, podłoga i zgięta rura. W każdym narysuj fałdę z atlasu, po 2 minuty. Potem zegnij w łokciu rękaw swojej bluzy i przerysuj fałdy w 5 minut.',
  czas: '20 minut',
};
// atlas 7 typów fałd (siedem praw fałd George'a B. Bridgmana)
const atRur = (() => {
  const y = naElipsie(24, 176, 170, 8);
  const xs = [24, 49, 77, 101, 127, 153, 176];
  const dol = xs.map((x) => [x, y(x)]);
  const gora = [[46, 30], [72, 30], [100, 30], [126, 30], [152, 30]];
  return rurki(gora, dol, { gl: 10, cien: 8, zak: 7, luk: 3 });
})();
const ATLAS = [
  { nazwa: 'Rurowe', skad: 'Tkanina zwisa z jednej linii podparcia i układa się w rurki, które rozszerzają się w dół. Na dole każda rurka kończy się łukiem.', gdzie: 'spódnica marszczona w pasie, zasłona, tył płaszcza pod karczkiem, nierozprasowane plisy',
    baza: [E('c', 'M14 22L186 22')],
    el: [D('M30 24Q38 32 46 26Q58 34 72 26Q86 34 100 26Q113 34 126 26Q139 34 152 26Q162 32 170 24'), D('M30 24C30 80 28 130 24 170'), D('M170 24C172 80 174 130 176 170'), ...atRur.linie.map(L), L(atRur.brzeg), ...atRur.haczyki.map(D), ...atRur.cienie.map(T2)] },
  { nazwa: 'Zygzakowe', skad: 'Rura z tkaniny ściśnięta wzdłuż składa się w naprzemienne załamania, jak harmonijka: raz z lewej, raz z prawej strony.', gdzie: 'nogawki spodni nad butem, za długie rękawy przy mankiecie, kolano luźnych spodni',
    baza: [E('c', 'M30 192L170 192')],
    el: [D('M74 6C74 50 74 84 72 100C76 104 78 108 76 112C72 122 70 132 72 142C76 146 78 150 76 154C72 164 70 176 72 188'), D('M126 6C126 50 128 92 130 118C126 124 124 128 126 132C130 144 130 154 128 162C124 166 122 170 124 174C128 180 128 186 128 188'), D('M72 188C84 194 116 194 128 188'), L('M76 110C92 106 112 112 128 122'), L('M126 130C108 132 90 136 76 148'), L('M76 152C92 152 110 158 126 170'), L('M124 176C108 176 94 180 82 188'), T2('M76 110C92 106 112 112 128 122L120 128C106 120 92 116 77 116Z'), T2('M76 152C92 152 110 158 126 170L116 172C104 164 90 160 76 158Z'), T('M126 130C108 132 90 136 76 148L88 146C100 140 112 136 126 136Z')] },
  { nazwa: 'Spiralne', skad: 'Tkanina owinięta wokół walca, np. ręki albo nogi, układa się skośnie dookoła obwodu, jak sprężyna. Fałdy biegną po skosie, nie poziomo.', gdzie: 'podwinięte rękawy, obcisłe rękawy na przedramieniu, legginsy, długie rękawiczki',
    baza: [],
    el: [D('M76 6C76 50 77 90 78 120C78 150 79 176 80 196'), D('M124 6C124 50 123 90 122 120C121 150 120 176 120 196'), L('M77 56C92 64 110 56 124 30'), L('M78 88C94 98 110 88 123 62'), L('M78 120C94 130 110 120 122 96'), L('M79 152C94 162 110 152 121 128'), L('M80 184C94 192 110 184 120 160'), T2('M78 88C94 98 110 88 123 62L123 72C110 96 94 104 78 96Z'), T2('M79 152C94 162 110 152 121 128L121 138C110 160 94 168 79 160Z'), T('M77 56C92 64 110 56 124 30L124 38C110 62 92 70 77 62Z')] },
  { nazwa: 'Połówkowe, na zgięciu', skad: 'Rura z tkaniny nagle zmienia kierunek. Po wewnętrznej stronie zgięcia tkanina zakłada się na pół obwodu i zamyka w oczko. Zewnętrzna strona zgięcia jest gładka i napięta.', gdzie: 'łokieć, kolano, spodnie w pachwinie przy siadaniu, talia przy pochyleniu',
    baza: [],
    el: [D('M6 56C70 52 128 54 162 66C184 76 192 98 190 128L186 196'), D('M6 124C50 126 84 128 104 132'), D('M120 150C122 170 122 186 120 196'), L('M60 126C84 108 120 100 142 114C156 124 154 146 136 150C126 152 116 146 114 138'), L('M114 138C104 142 100 152 106 162C112 172 118 182 120 196'), L('M30 122C50 114 70 110 90 110'), D('M100 64C146 68 176 86 182 122'), T2('M142 114C156 124 154 146 136 150C126 152 116 146 114 138C126 142 140 136 142 124Z'), T('M60 126C84 108 120 100 142 114C120 108 90 114 70 128Z'), T('M114 138C104 142 100 152 106 162C112 172 118 182 120 196L124 196C122 180 116 166 114 156C112 148 114 142 120 140Z')] },
  { nazwa: 'Zwisające', skad: 'Tkanina wisi między dwoma punktami podparcia i tworzy łuki w kształcie U albo V, jedne pod drugimi. Głębokość łuku zależy od ilości tkaniny i odległości punktów.', gdzie: 'dekolt typu woda, szal na ramionach, peleryna, tkanina w kroku między kolanami',
    baza: [E('o', kolo(36, 30, 4)), E('o', kolo(164, 30, 4))],
    el: [D('M36 30C70 36 130 36 164 30'), L('M40 32C72 66 128 66 160 32'), L('M44 34C70 98 130 98 156 34'), L('M48 36C72 128 128 128 152 36'), L('M36 30C52 150 148 150 164 30'), T('M40 32C72 66 128 66 160 32C130 54 70 54 40 32Z'), T2('M44 34C70 98 130 98 156 34C128 84 72 84 44 34Z'), T2('M48 36C72 128 128 128 152 36C126 114 74 114 48 36Z')] },
  { nazwa: 'Opadające', skad: 'Tkanina zwisa z jednego punktu i rozchodzi się stożkiem w dół. Fałdy zbiegają się w punkcie podparcia, a ich końce skręcają się i zawijają.', gdzie: 'chusta trzymana za róg, kaskada z boku sukienki, rogi asymetrycznej spódnicy, wiązanie przy pasie',
    baza: [E('o', kolo(100, 16, 4))],
    el: [D('M100 16C80 60 52 118 34 172'), D('M100 16C122 60 150 118 168 170'), L('M100 16C88 70 68 128 52 178'), L('M100 16C96 80 90 140 84 184'), L('M100 16C104 80 112 140 118 186'), L('M100 16C112 70 132 128 150 178'), L('M34 172C38 184 48 186 52 178C58 192 78 196 84 184C94 196 110 196 118 186C128 196 144 192 150 178C156 182 164 180 168 170'), D('M52 178C54 172 58 170 62 172'), D('M118 186C120 180 124 178 128 180'), T2('M100 16C88 70 68 128 52 178L62 184C76 130 92 72 100 16Z'), T2('M100 16C104 80 112 140 118 186L128 190C120 140 108 80 100 16Z'), T('M100 16C112 70 132 128 150 178L160 176C142 126 118 70 100 16Z')] },
  { nazwa: 'Bezwładne', skad: 'Tkanina leży na powierzchni bez napięcia. Fałdy się spłaszczają, łamią i nachodzą na siebie, nie mają jednego kierunku.', gdzie: 'tren sukni na podłodze, ubranie rzucone na krzesło, spódnica rozłożona przy siedzeniu',
    baza: [E('c', 'M0 196L200 196')],
    el: [L('M20 120C40 100 80 96 104 108C128 96 170 98 182 118C194 136 178 150 186 166C190 180 160 188 130 180C104 192 60 190 40 176C16 166 8 140 20 120Z'), L('M40 130C60 122 84 126 100 140C112 150 130 152 150 144'), L('M60 170C76 158 92 156 110 164'), L('M120 112C126 124 124 138 116 148'), D('M150 160C160 156 170 158 178 164'), D('M30 150C40 146 50 148 56 154'), T2('M40 130C60 122 84 126 100 140C112 150 130 152 150 144C130 160 110 158 96 148C82 136 60 130 40 134Z'), T('M60 170C76 158 92 156 110 164C96 168 80 172 64 176Z'), T('M120 112C126 124 124 138 116 148C110 140 112 124 120 112Z')] },
];

// ---------- 7. Ubranie na ciele ----------
const MASKA_REKI = 'M1650 1072L1770 1092L1780 1150L1500 1360L1440 1410L1390 1470L1330 1520L1290 1520L1270 1490L1300 1450L1360 1400L1440 1330L1520 1240Z';
const sukDol = (() => {
  const y = naElipsie(872, 1628, 2150, 90);
  const xs = [872, 990, 1120, 1262, 1400, 1520, 1628];
  const dol = xs.map((x) => [x, y(x)]);
  dol[0][1] = 2164; dol[dol.length - 1][1] = 2150;
  const gora = [[1036, 1420], [1150, 1290], [1250, 1600], [1440, 1470], [1486, 1560]];
  return rurki(gora, dol, { gl: 16, cien: 44, zak: 14, luk: 30, blask: 0.3 });
})();
const SUK = {
  podparcie: [G(kolo(1060, 700, 26)), G(kolo(1360, 728, 26)), G(kolo(1070, 1010, 26)), G(kolo(1330, 1040, 26)), G(kolo(1488, 1450, 30))],
  goraKsztalt: 'M1040 698C1052 694 1072 694 1088 698C1110 790 1180 840 1250 820C1290 806 1316 770 1328 728C1350 730 1372 734 1392 740C1408 792 1428 848 1446 890C1432 966 1402 1078 1352 1188C1250 1214 1100 1206 1012 1180C1002 1060 994 950 988 838C1006 806 1032 754 1040 698Z',
  gora: [
    L('M1040 698C1052 694 1072 694 1088 698'), L('M1088 698C1110 790 1180 840 1250 820C1290 806 1316 770 1328 728'), L('M1328 728C1350 730 1372 734 1392 740'),
    L('M1040 698C1032 754 1006 806 988 838'), L('M1392 740C1408 792 1428 848 1446 890'),
    L('M988 838C994 950 1002 1060 1012 1180'), L('M1446 890C1432 966 1402 1078 1352 1188'),
    L('M1012 1180C1100 1206 1250 1214 1352 1188'),
  ],
  luz: [
    L('M1352 1188C1414 1258 1474 1370 1492 1452C1530 1650 1586 1900 1628 2150'),
    L('M1012 1180C996 1290 968 1420 956 1520C936 1700 904 1950 872 2164'),
  ],
  grawitacja: [L(sukDol.brzeg), ...sukDol.linie.map((d, i) => (i === 2 ? D(d) : L(d))), ...sukDol.haczyki.map(D), D('M1340 1900C1350 2000 1360 2080 1366 2150'), D('M1060 1880C1056 1980 1052 2060 1050 2140')],
  forma: [
    G('M872 2164C980 2112 1500 2104 1628 2150'),
    D('M1100 760C1086 860 1084 960 1094 1060C1098 1110 1100 1150 1100 1194'), D('M1340 790C1356 870 1366 960 1354 1060C1346 1110 1336 1160 1328 1200'),
    D('M1462 1424C1426 1362 1388 1304 1360 1262'), D('M1476 1384C1446 1336 1416 1292 1390 1256'),
  ],
};
const SUKIENKA_KSZTALT = 'M1040 698C1052 694 1072 694 1088 698C1110 790 1180 840 1250 820C1290 806 1316 770 1328 728C1350 730 1372 734 1392 740C1408 792 1428 848 1446 890C1432 966 1402 1078 1352 1188C1414 1258 1474 1370 1492 1452C1530 1650 1586 1900 1628 2150' +
  dalej(odwroc('M872 2164' + sukDol.ciagly.replace(/L[^C]*/g, ''))) + 'C904 1950 936 1700 956 1520C968 1420 996 1290 1012 1180C1002 1060 994 950 988 838C1006 806 1032 754 1040 698Z';
const sukienkaKontur = [].concat(SUK.gora, SUK.luz, SUK.grawitacja, SUK.forma.filter((e) => e.k !== 'g'));
const croqBiodroBlada = croq(CROQ_BIODRO).map((e) => E('c', e.d));
const L7 = {
  id: 'na-ciele', tytul: 'Jak ubranie leży na ciele', krotko: 'Podparcie, napięcie, luz i grawitacja.',
  wstep: 'Ubranie odpowiada na trzy rzeczy: gdzie dotyka ciała (napięcie), gdzie od niego odstaje (luz) i jak ciągnie je w dół grawitacja. Zanim narysujesz fałdę, odpowiedz sobie, która z nich ją robi.',
  ar: '3 / 4',
  kroki: [
    { scena: { vb: '700 560 1100 1760', baza: croqBiodroBlada, maska: MASKA_REKI }, t: 'Punkty podparcia', o: 'Zaznacz, gdzie ubranie opiera się na ciele: ramiona, biust, wysokie biodro. W pozie z biodrem spódnica wisi głównie na biodrze nogi podporowej.', el: SUK.podparcie },
    { t: 'Napięcie', o: 'Tam, gdzie ubranie przylega, kontur idzie tuż przy ciele: od ramion przez biust do talii. Szew w talii biegnie dookoła tułowia, więc jest łukiem, nie prostą.', el: [E('w', SUK.goraKsztalt), ...SUK.gora] },
    { t: 'Luz', o: 'Poniżej podparcia tkanina odstaje od ciała. Po stronie wysokiego biodra spódnica odchodzi od niego ukośnie, po stronie niskiego biodra zostaje więcej luzu.', el: [E('w', SUKIENKA_KSZTALT), ...SUK.luz] },
    { t: 'Grawitacja', o: 'Fałdy spadają pionowo w dół od punktów podparcia, nawet gdy biodra są przechylone. Każda fałda kończy się na dole łukiem, więc dół spódnicy faluje.', el: SUK.grawitacja },
    { t: 'Forma pod spodem', o: 'Linie na ubraniu owijają się wokół ciała: dół spódnicy to spłaszczona elipsa, szwy przy biuście wyginają się po jego kształcie. Od wysokiego biodra do talii biegną krótkie linie naciągu.', el: SUK.forma },
  ],
  cwiczenie: 'Na arkuszu są dwie sylwetki z zaznaczonymi punktami podparcia. Na pierwszej narysuj dopasowaną sukienkę, na drugiej tę samą sukienkę luźną, z paskiem. Porównaj, gdzie powstały fałdy i dlaczego.',
  czas: '20 minut',
};

// ---------- 8. Rysowanie tkanin ----------
const spod = (() => {
  const y = naElipsie(26, 274, 350, 22);
  const xs = [26, 66, 106, 148, 190, 234, 274];
  const dol = xs.map((x) => [x, y(x)]);
  const gora = [[102, 62], [126, 130], [146, 62], [178, 150], [198, 62]];
  return rurki(gora, dol, { gl: 8, cien: 14, zak: 6, luk: 6, blask: 0.34 });
})();
const SPOD = 'M26 350' + spod.ciagly + 'C250 260 226 140 213 58L87 58C74 140 50 260 26 350Z';
const pasek = 'M88 40L212 40L213 58L87 58Z';
const skosy = []; for (let x = -320; x < 320; x += 8) skosy.push(`M${x} 50L${x + 340} 390`);
const L8 = {
  id: 'renderowanie', tytul: 'Rysowanie tkanin w Procreate', krotko: 'Kolor, cień, tekstura, blask, detale.',
  wstep: 'Każdą tkaninę maluje się w tej samej kolejności warstw. Różni się tylko kontrast cieni, kształt blasków i tekstura. Szczegóły dla 12 tkanin są w ściądze z pakietu.',
  ar: '3 / 4',
  kroki: [
    { scena: { vb: '0 24 300 380', baza: [E('c', 'M87 58C74 140 50 260 26 350'), E('c', 'M213 58C226 140 250 260 274 350'), E('c', spod.brzeg), E('c', pasek), ...spod.linie.map((d) => E('c', d))] }, t: 'Kolor płaski', o: 'Na nowej warstwie pod konturem wypełnij ubranie kolorem bazowym. Najszybciej: na warstwie konturu włącz Referencję i przeciągnij kolor do środka kształtu (ColorDrop).', el: [T(SPOD), T(pasek)] },
    { t: 'Cień', o: 'Nowa warstwa nad kolorem, maska przycinająca (Clipping Mask), tryb Mnożenie (Multiply). Cień maluj w dolinach fałd i po stronie odwróconej od światła.', el: [...spod.cienie.map(T2), T2('M213 58C226 140 250 260 274 350C266 358 258 362 252 362C240 270 222 150 204 60Z')] },
    { t: 'Tekstura', o: 'Wstaw teksturę z pakietu, np. denim.png, jako warstwę nad kolorem, z maską przycinającą i w trybie Mnożenie. Zmniejsz ją do skali ubrania.', el: [E('h', skosy.join(''), { clip: SPOD })] },
    { t: 'Blask', o: 'Nowa warstwa z maską przycinającą w trybie Ekran (Screen) albo Dodaj (Add). Blask kładź na grzbietach fałd od strony światła. Na satynie jest wąski i ostry, na denimie prawie go nie ma.', el: spod.blaski.map(B) },
    { t: 'Detale i kontur', o: 'Na końcu stębnówka (pędzle z pakietu 9-pedzle), guzik i kontur. Kontur zostaje na samej górze, żeby był czysty.', el: [E('s', 'M90 53L210 53'), E('s', 'M97 64C86 140 66 250 44 336'), E('s', 'M203 64C214 140 234 250 256 336'), L(kolo(150, 49, 4.5)), L('M87 58C74 140 50 260 26 350'), L('M213 58C226 140 250 260 274 350'), L(spod.brzeg), L(pasek), ...spod.linie.map((d, i) => (i % 2 ? D(d) : L(d))), ...spod.haczyki.map(D)] },
  ],
  cwiczenie: 'Na arkuszu jest sześć tych samych spódnic. Pomaluj je jako denim, satynę, tiul, skórę, dzianinę i len, po 3 minuty na każdą. Zapisz obok, ile warstw było potrzebnych.',
  czas: '20 minut',
};

// ---------- 9. Światło i cień ----------
const kula = kolo(130, 210, 80);
const L9 = {
  id: 'swiatlo', tytul: 'Cieniowanie i światło', krotko: 'Kula, walec, cień własny i rzucony.',
  wstep: 'Cień zależy od kształtu, nie od koloru. Gdy wiesz, skąd pada światło, każdą część ciała i ubrania możesz potraktować jak kulę albo walec.',
  ar: '1 / 1',
  kroki: [
    { scena: { vb: '0 20 400 380', baza: [E('w', kula, { z: 0.9 }), E('c', kula), E('w', 'M250 120L330 120L330 290C330 306 250 306 250 290Z', { z: 0.9 }), E('c', 'M250 120L250 290'), E('c', 'M330 120L330 290'), E('c', elipsa(290, 120, 40, 12)), E('c', 'M250 290C250 306 330 306 330 290')] }, t: 'Źródło światła', o: 'Wybierz jedno źródło światła i zaznacz je strzałką na marginesie. W ilustracji modowej światło pada zwykle z góry i z przodu, lekko z boku.', el: [L('M26 40L66 80'), L('M50 76L66 80L62 64'), G('M74 88L96 110'), G('M110 46L250 116')] },
    { t: 'Granica cienia', o: 'Na kuli granica światła i cienia jest łukiem, na walcu prostą wzdłuż osi. Leży po stronie odwróconej od światła, nie na samej krawędzi.', el: [L('M186.6 153.4Q165.4 245.4 73.4 266.6'), L('M312 124L312 303')] },
    { t: 'Cień własny i rzucony', o: 'Za granicą cienia jest cień własny. Cień rzucony pada na podłoże po przeciwnej stronie niż światło i jest najciemniejszy tuż przy przedmiocie.', el: [T2('M186.6 153.4Q165.4 245.4 73.4 266.6A80 80 0 0 0 186.6 153.4Z'), T2('M312 124L330 120L330 290C330 296 322 302 312 303Z'), E('t2', 'M96 284C130 306 220 314 246 300C228 290 190 282 150 280C130 280 110 280 96 284Z', { z: 0.5 }), E('t2', 'M300 300C330 306 370 304 396 296C380 290 350 288 330 290Z', { z: 0.5 }), T('M186.6 153.4Q165.4 245.4 73.4 266.6Q150 220 186.6 153.4Z')] },
    { t: 'Światło odbite i blask', o: 'W cieniu przy krawędzi zostaw wąski, jaśniejszy pas: to światło odbite od podłoża. Blask to mała jasna plama najbliżej źródła światła.', el: [B('M102 284A80 80 0 0 0 207 190Q196 252 102 284Z'), B(kolo(100, 176, 10)), B('M324 124L328 123L328 292L324 297Z'), B('M264 128L271 128L271 302L264 301Z')] },
    { scena: { vb: '780 500 920 1000', baza: croq(CROQ_PRZOD).map((e) => E('c', e.d)) }, t: 'Na sylwetce', o: 'Szyja to walec, ręce to walce, biust to dwie kule. Przy świetle z lewej cień leży pod brodą na szyi, pod biustem i po prawej stronie tułowia i rąk.', el: [T2('M1190 566C1214 598 1266 600 1292 570L1292 646C1266 668 1222 670 1190 640Z'), T('M1190 640C1222 670 1266 668 1292 646L1300 690C1266 714 1220 714 1186 690Z'), T2('M1478 860C1472 960 1442 1090 1407 1182C1422 1262 1470 1360 1500 1450L1450 1474C1420 1380 1360 1280 1350 1190C1376 1080 1410 960 1420 860C1440 850 1462 850 1478 860Z'), T2('M1548 750C1566 800 1578 900 1584 1015C1592 1120 1604 1230 1624 1333C1632 1400 1634 1460 1638 1500L1604 1500C1596 1440 1588 1380 1580 1333C1562 1230 1552 1120 1546 1015C1540 900 1530 800 1512 760C1524 752 1536 748 1548 750Z'), T2('M990 890C984 960 970 1060 958 1180C946 1290 934 1380 924 1460L896 1460C906 1380 918 1290 928 1180C940 1060 952 960 960 900C970 892 980 888 990 890Z'), T('M1046 986C1070 1016 1110 1026 1140 1008L1138 1030C1104 1046 1066 1036 1042 1006Z'), T('M1300 1000C1330 1028 1390 1034 1436 1004L1430 1030C1390 1056 1328 1052 1298 1022Z'), L('M800 540L860 600'), L('M836 594L860 600L854 576')] },
  ],
  cwiczenie: 'Na arkuszu są kule, walce i sylwetka. Zacieniuj bryły trzema tonami (światło, cień własny, cień rzucony) w 5 minut. Potem przenieś te same cienie na sylwetkę. Światło zawsze z lewej góry.',
  czas: '15 minut',
};

// ---------- 10. Od szkicu do ilustracji ----------
const szkic = [];
sukienkaKontur.forEach((e, i) => { szkic.push(D(przesun(e.d, (i % 3) * 8 - 8, (i % 2) * 10 - 5))); if (i % 2 === 0) szkic.push(D(przesun(e.d, 10, 7))); });
const L10 = {
  id: 'warstwy', tytul: 'Od szkicu do ilustracji', krotko: 'Kolejność warstw w Procreate.',
  wstep: 'Gotowa ilustracja to kilka warstw w stałej kolejności. Dzięki temu poprawiasz kolor bez ruszania linii i odwrotnie. Tabela pod krokami pokazuje panel Warstwy od góry do dołu.',
  ar: '3 / 4',
  kroki: [
    { scena: { vb: '640 180 1220 2900', maska: MASKA_REKI }, t: 'Sylwetka', o: 'Wstaw szablon sylwetki z pakietu (6-procreate albo 7-pozy) i ustaw krycie ok. 30%. Zablokuj tę warstwę.', el: croq(CROQ_BIODRO).map((e) => E('c', e.d, { nowa: true })) },
    { t: 'Szkic', o: 'Nowa warstwa: luźny szkic ubrania. Kilka linii obok siebie to nic złego, szukasz kształtu, nie czystej kreski.', el: szkic },
    { scena: { vb: '640 180 1220 2900', baza: croqBiodroBlada, maska: MASKA_REKI }, t: 'Kontur', o: 'Zmniejsz krycie szkicu, dodaj warstwę nad nim i obrysuj ubranie jedną czystą linią. Potem ukryj szkic, a sylwetkę zostaw tylko tam, gdzie widać ciało.', el: [E('w', SUKIENKA_KSZTALT), ...sukienkaKontur] },
    { t: 'Kolor', o: 'Warstwa Kolor leży pod konturem. Skóra, góra i dół mogą mieć osobne warstwy, wtedy łatwo zmienisz jeden kolor.', el: [T(SUKIENKA_KSZTALT)] },
    { t: 'Cienie', o: 'Nad kolorem warstwa z maską przycinającą w trybie Mnożenie. Cień w dolinach fałd, pod biustem i po stronie odwróconej od światła.', el: [...sukDol.cienie.map(T2), T2('M1446 890C1432 966 1402 1078 1352 1188L1310 1196C1356 1080 1392 966 1412 880Z'), T2('M1352 1188C1414 1258 1474 1370 1492 1452C1530 1650 1586 1900 1628 2150C1612 2162 1590 2170 1570 2172C1540 1920 1500 1680 1460 1480C1430 1380 1390 1290 1352 1236Z'), T2('M1100 1060C1140 1090 1220 1092 1262 1062L1262 1084C1220 1112 1140 1112 1100 1082Z')] },
    { t: 'Blaski i tło', o: 'Blaski na warstwie z maską w trybie Ekran albo Dodaj, potem tło na samym dole. Tło nie musi wypełniać całej kartki, wystarczy plama za sylwetką.', el: [...sukDol.blaski.map(B), B('M1012 900C1016 980 1024 1080 1034 1160L1048 1160C1040 1080 1032 980 1028 900Z'), E('t', 'M1060 420L1760 420L1760 2620L1060 2620Z', { pod: true })] },
  ],
  cwiczenie: 'Zrób jeden look od zera na arkuszu z sylwetką w 20 minut: 3 minuty szkic, 5 kontur, 5 kolor, 4 cienie, 3 blaski i tło. Nazwij warstwy tak jak w tabeli.',
  czas: '20 minut',
};

const LEKCJE = [L1, L2, L3, L4, L5, L6, L7, L8, L9, L10];

// ---------- rysowanie SVG ----------
// tusz bieżącego rysunku: kolor Pracowni na białym płótnie (Kolor.plotno() z kolor.js), czytany na początku rysunku
let TUSZ = { linia: '#FF2E93', fuksja: '#D6006E' };
function tusz() { if (window.Kolor) TUSZ = Kolor.plotno(); return TUSZ; }
const kolA = (hex, a) => (window.Kolor ? Kolor.rgba(hex, a) : hex);
const KOL = { stary: '#141414', get nowy() { return TUSZ.linia; } };
const KOLEJNOSC = { w: 0.8, t: 1, t2: 1, h: 1, b: 2, c: 0, g: 3, d: 4, s: 4, l: 5, o: 6, x: 7 };
let licznik = 0;
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
function elementSVG(e, nowy, skala, tryb) {
  const kol = nowy ? KOL.nowy : KOL.stary;
  const ns = ' vector-effect="non-scaling-stroke"';
  const mini = tryb === 'mini' || tryb === 'mini-c';
  if (tryb === 'mini-c' && e.k === 'c') return `<path d="${e.d}" fill="none" stroke="${KOL.nowy}" stroke-width="1"${ns}/>`;
  if (mini && (e.k === 'c' || e.k === 'w' || e.k === 'b' || e.k === 'x' || e.k === 'g' || e.k === 'h')) return '';
  switch (e.k) {
    case 'l': return `<path d="${e.d}" fill="none" stroke="${kol}" stroke-width="${mini ? 1.6 : 2}" stroke-linecap="round" stroke-linejoin="round"${ns}/>`;
    case 'd': return `<path d="${e.d}" fill="none" stroke="${kol}" stroke-width="${mini ? 1 : 1.2}" stroke-linecap="round" stroke-linejoin="round"${ns}/>`;
    case 's': return `<path d="${e.d}" fill="none" stroke="${kol}" stroke-width="1.1" stroke-dasharray="3 2.5"${ns}/>`;
    case 'g': return mini ? '' : `<path d="${e.d}" fill="none" stroke="${kol}" stroke-opacity="${nowy ? 1 : 0.4}" stroke-width="1.1" stroke-dasharray="5 4" stroke-linecap="round"${ns}/>`;
    case 'c': return `<path d="${e.d}" fill="none" stroke="${e.nowa && nowy ? KOL.nowy : KOL.stary}" stroke-opacity="${e.nowa && nowy ? 0.9 : 0.28}" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"${ns}/>`;
    case 't': return `<path d="${e.d}" fill="${kol}" fill-opacity="${nowy ? 0.3 : 0.12}" stroke="none"/>`;
    case 't2': return `<path d="${e.d}" fill="${kol}" fill-opacity="${nowy ? 0.5 : 0.26}" stroke="none"/>`;
    case 'b': return `<path d="${e.d}" fill="#fff" stroke="${nowy ? KOL.nowy : 'none'}" stroke-width="1" stroke-dasharray="${nowy ? '2 2' : '0'}"${ns}/>`;
    case 'o': return `<path d="${e.d}" fill="${kol}" stroke="none"/>`;
    case 'w': return `<path d="${e.d}" fill="#fff" stroke="none"/>`;
    case 'h': { const id = 'ilc' + (++licznik); return `<clipPath id="${id}"><path d="${e.clip}"/></clipPath><path clip-path="url(#${id})" d="${e.d}" fill="none" stroke="${kol}" stroke-opacity="${nowy ? 0.7 : 0.35}" stroke-width="0.8"${ns}/>`; }
    case 'x': { if (mini) return ''; const [x, y, s, size, a] = e.d; return `<text x="${x}" y="${y}" font-family="Sofia Sans, sans-serif" font-weight="600" font-size="${size}" text-anchor="${a}" fill="${nowy ? TUSZ.fuksja : '#5B5B5B'}">${esc(s)}</text>`; }
  }
  return '';
}
function scenaKroku(L, i) {
  let s = 0;
  for (let j = 0; j <= i; j++) if (L.kroki[j].scena) s = j;
  return s;
}
// zwraca znacznik <svg> dla kroku i (od 0). tryb: 'krok' (domyślnie) albo 'mini' (wszystko różowe, bez pomocniczych)
function svg(L, i, tryb) {
  tusz();
  const s0 = scenaKroku(L, i), sc = L.kroki[s0].scena;
  const warstwy = [];
  (sc.baza || []).forEach((e) => warstwy.push({ e, nowy: false, baza: true }));
  for (let j = s0; j <= i; j++) L.kroki[j].el.forEach((e) => warstwy.push({ e, nowy: tryb && tryb.startsWith('mini') ? true : j === i }));
  const zz = (e) => (e.z !== undefined ? e.z : KOLEJNOSC[e.k]);
  warstwy.sort((a, b) => (b.e.pod ? 1 : 0) - (a.e.pod ? 1 : 0) || zz(a.e) - zz(b.e));
  const maskaId = sc.maska ? 'ilm' + (++licznik) : null;
  let wnetrze = '';
  if (maskaId) {
    const [x, y, w, h] = sc.vb.split(' ').map(Number);
    wnetrze += `<mask id="${maskaId}" maskUnits="userSpaceOnUse" x="${x}" y="${y}" width="${w}" height="${h}"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff"/><path d="${sc.maska}" fill="#000"/></mask>`;
  }
  // kolejność: najpierw tło (pod), potem baza i reszta; maskowane elementy w grupie z maską
  const pod = warstwy.filter((w) => w.e.pod).map((w) => elementSVG(w.e, w.nowy, 1, tryb)).join('');
  if (maskaId) {
    const bazaS = warstwy.filter((w) => !w.e.pod && (w.baza || w.e.k === 'c')).map((w) => elementSVG(w.e, w.nowy, 1, tryb)).join('');
    const reszta = warstwy.filter((w) => !w.e.pod && !w.baza && w.e.k !== 'c').map((w) => elementSVG(w.e, w.nowy, 1, tryb)).join('');
    wnetrze += pod + bazaS + `<g mask="url(#${maskaId})">${reszta}</g>`;
  } else {
    wnetrze += warstwy.map((w) => elementSVG(w.e, w.nowy, 1, tryb)).join('');
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${sc.vb}" preserveAspectRatio="xMidYMid meet">${wnetrze}</svg>`;
}
function svgAtlas(a) {
  tusz();
  const w = [];
  a.baza.forEach((e) => w.push({ e, nowy: false }));
  a.el.forEach((e) => w.push({ e, nowy: e.k === 'l' || e.k === 't' || e.k === 't2' }));
  w.sort((p, q) => KOLEJNOSC[p.e.k] - KOLEJNOSC[q.e.k]);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${w.map((x) => elementSVG(x.e, x.nowy, 1)).join('')}</svg>`;
}

// ---------- arkusze ćwiczeń (PNG A4, 2480 × 3508 px, 300 dpi) ----------
const A4 = { w: 2480, h: 3508, m: 150 };
const DPI = 300;
const PRZEW = { l: 0.5, d: 0.42, g: 0.34, c: 0.3, s: 0.4, t: 0.08, t2: 0.12, o: 0.5, x: 0.75 };
// rysuje elementy (w układzie vb) w prostokącie r = [x, y, w, h], z opcjonalnym obrotem i odbiciem
function wstaw(ctx, elementy, vb, r, o) {
  o = o || {};
  const [vx, vy, vw, vh] = vb.split(' ').map(Number);
  const sk = Math.min(r[2] / vw, r[3] / vh) * (o.skala || 1);
  const cx = r[0] + r[2] / 2, cy = r[1] + r[3] / 2;
  ctx.save();
  ctx.translate(cx, cy);
  if (o.obrot) ctx.rotate(o.obrot * Math.PI / 180);
  ctx.scale(o.lustro ? -sk : sk, sk);
  ctx.translate(-(vx + vw / 2), -(vy + vh / 2));
  const kol = (a) => kolA(TUSZ.linia, a);
  elementy.forEach((e) => {
    if (e.k === 'w' || e.k === 'b' || e.k === 'h') return;
    if (e.k === 'x') {
      const [x, y, s, size, a] = e.d;
      ctx.save(); ctx.translate(x, y); ctx.scale(o.lustro ? -1 : 1, 1);
      ctx.font = `600 ${size}px "Sofia Sans", sans-serif`; ctx.textAlign = a === 'end' ? 'right' : a === 'start' ? 'left' : 'center';
      ctx.fillStyle = kolA(TUSZ.fuksja, 0.7); ctx.fillText(s, 0, 0); ctx.restore();
      return;
    }
    const p = new Path2D(e.d);
    if (e.k === 't' || e.k === 't2' || e.k === 'o') { ctx.fillStyle = kol(PRZEW[e.k]); ctx.fill(p); return; }
    ctx.strokeStyle = kol(PRZEW[e.k] || 0.4);
    ctx.lineWidth = ({ l: 5, d: 3.5, g: 3, c: 3, s: 3 }[e.k] || 3) / sk;
    ctx.setLineDash(e.k === 'g' ? [18 / sk, 14 / sk] : e.k === 's' ? [10 / sk, 8 / sk] : []);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.stroke(p);
  });
  ctx.restore();
}
function napis(ctx, s, x, y, size, a, alfa) {
  ctx.save(); ctx.font = `600 ${size}px "Sofia Sans", sans-serif`; ctx.textAlign = a || 'left';
  ctx.fillStyle = kolA(TUSZ.fuksja, alfa || 0.75); ctx.fillText(s, x, y); ctx.restore();
}
function siatka(kol, wier, top, dol) {
  const m = A4.m, t = top || 240, d = dol || 3300;
  const w = (A4.w - 2 * m) / kol, h = (d - t) / wier, out = [];
  for (let j = 0; j < wier; j++) for (let i = 0; i < kol; i++) out.push([m + i * w, t + j * h, w, h]);
  return out;
}
const tylkoPomocnicze = (lista, k) => lista.filter((e) => e.k !== 'x').map((e) => E(k || (e.k === 'l' ? 'd' : e.k), e.d));
const ARKUSZE = [
  // 1. proporcje
  (ctx) => {
    const kom = siatka(3, 1, 230, 3330), vb = '760 170 980 3200';
    const siat = [...l1krok1.filter((e) => e.k !== 'x'), ...l1krok2.filter((e) => e.k !== 'x')];
    wstaw(ctx, [...siat, ...l1bryly], vb, kom[0]);
    wstaw(ctx, siat, vb, kom[1]);
    wstaw(ctx, [...l1krok1.filter((e) => e.k !== 'x'), ...l1poza.filter((e) => e.k !== 'x')], '700 170 1100 3240', kom[2]);
    napis(ctx, 'obrysuj bryły', kom[0][0] + kom[0][2] / 2, 210, 40, 'center'); napis(ctx, 'tylko z siatki', kom[1][0] + kom[1][2] / 2, 210, 40, 'center');
    napis(ctx, 'poza: pion, ramiona, biodra', kom[2][0] + kom[2][2] / 2, 210, 40, 'center');
  },
  // 2. twarz
  (ctx) => {
    const kom = siatka(3, 4), vb = '0 30 300 400';
    const przod = [L(glowaPrzod), G('M150 40L150 346'), G('M36 191L264 191'), ...L2.kroki[1].el];
    const tq = [...glowa34, ...os34];
    kom.forEach((r, i) => wstaw(ctx, i < 6 ? przod : tq, vb, r, { skala: 0.92 }));
    napis(ctx, 'en face', A4.m, 215, 40); napis(ctx, '3/4', A4.m, 215 + (3300 - 240) / 2, 40);
  },
  // 3. włosy
  (ctx) => {
    const kom = siatka(3, 2), vb = '0 20 300 400';
    const el = [...twarzBaza.map((e) => E('c', e.d)), ...L3.kroki[0].el];
    kom.forEach((r) => wstaw(ctx, el, vb, r, { skala: 0.92 }));
  },
  // 4. dłonie
  (ctx) => {
    const kom = siatka(3, 3), vb = '20 0 280 340';
    const rek = [...L4.kroki[1].el.map((e) => E('g', e.d)), G('M106 172C130 184 168 184 192 168')];
    const bok = L4.kroki[4].el.filter((e) => e.k === 'g');
    const ust = [{ obrot: 0 }, { obrot: -18 }, { obrot: 18, lustro: true }, { lustro: true }, { obrot: 30 }, { obrot: -30, lustro: true }];
    kom.forEach((r, i) => wstaw(ctx, i < 6 ? rek : bok, vb, r, Object.assign({ skala: 0.85 }, ust[i] || { obrot: (i - 7) * 20 })));
  },
  // 5. stopy
  (ctx) => {
    const kom = siatka(2, 3, 240, 3300);
    [0, 40, 80].forEach((h, j) => {
      const ball = [225, 272], dl = 135, hx = ball[0] - Math.sqrt(dl * dl - h * h), hy = 272 - h;
      const t = Math.asin(h / dl), ax = -100, ay = -52;
      const kx = ball[0] + ax * Math.cos(t) - ay * Math.sin(t), ky = ball[1] + ax * Math.sin(t) + ay * Math.cos(t);
      const el = [D('M30 272L360 272'), G(`M${r1(hx)} ${r1(hy)}L225 272L282 272L${r1(kx)} ${r1(ky)}Z`), O(225, 272, 4), D(`M${r1(hx)} ${r1(hy)}L${r1(hx)} 272`), G(`M${r1(kx - 30)} 0L${r1(kx - 30)} ${r1(ky - 20)}`), G(`M${r1(kx + 26)} 0L${r1(kx + 26)} ${r1(ky - 30)}`), X(330, 40, ['obcas 0 cm', 'obcas 5 cm', 'obcas 10 cm'][j], 18, 'end')];
      wstaw(ctx, el, '20 0 340 300', kom[j * 2]);
      wstaw(ctx, [G('M166 0C162 60 162 110 168 148'), G('M232 0C236 60 236 100 230 124'), D('M230 128C238 134 238 146 230 152'), D('M170 148C162 156 162 168 170 174'), G('M168 172L200 292L230 152')], '20 0 340 300', kom[j * 2 + 1]);
    });
  },
  // 6. fałdy
  (ctx) => {
    const kom = siatka(4, 2, 260, 3300);
    ATLAS.forEach((a, i) => {
      wstaw(ctx, [...a.baza, ...a.el.filter((e) => e.k === 'd')], '0 0 200 200', [kom[i][0], kom[i][1] + 60, kom[i][2], kom[i][3] - 120], { skala: 0.9 });
      napis(ctx, a.nazwa, kom[i][0] + kom[i][2] / 2, kom[i][1] + 50, 40, 'center');
    });
    wstaw(ctx, reka.map((e) => E('g', e.d)), '10 0 300 310', [kom[7][0], kom[7][1] + 60, kom[7][2], kom[7][3] - 120], { skala: 0.9 });
    napis(ctx, 'Rękaw na zgiętej ręce', kom[7][0] + kom[7][2] / 2, kom[7][1] + 50, 40, 'center');
  },
  // 7. ubranie na ciele
  (ctx) => {
    const kom = siatka(2, 1, 240, 3330);
    const pkt = [G(kolo(1100, 715, 30)), G(kolo(1380, 715, 30)), G(kolo(1100, 980, 30)), G(kolo(1380, 980, 30)), G(kolo(990, 1470, 34)), G(kolo(1490, 1470, 34))];
    wstaw(ctx, [...croq(CROQ_PRZOD).map((e) => E('c', e.d)), ...pkt], '640 170 1200 3200', kom[0]);
    wstaw(ctx, [...croq(CROQ_BIODRO).map((e) => E('c', e.d)), ...SUK.podparcie.map((e) => E('g', e.d))], '600 170 1320 3240', kom[1]);
  },
  // 8. renderowanie
  (ctx) => {
    const kom = siatka(3, 2, 260, 3300), nazwy = ['denim', 'satyna', 'tiul', 'skóra', 'dzianina', 'len'];
    const el = [D('M87 58C74 140 50 260 26 350'), D('M213 58C226 140 250 260 274 350'), D(spod.brzeg), D(pasek), ...spod.linie.map(G)];
    kom.forEach((r, i) => { wstaw(ctx, el, '0 24 300 380', [r[0], r[1] + 60, r[2], r[3] - 80], { skala: 0.9 }); napis(ctx, nazwy[i], r[0] + r[2] / 2, r[1] + 50, 40, 'center'); });
  },
  // 9. światło
  (ctx) => {
    const g = L9.kroki[0].scena.baza.filter((e) => e.k === 'c');
    const strz = [D('M26 40L66 80'), D('M50 76L66 80L62 64')];
    siatka(2, 1, 240, 1240).forEach((r) => wstaw(ctx, [...g, ...strz], '0 20 400 380', r, { skala: 0.95 }));
    const dol = siatka(2, 1, 1300, 3330);
    wstaw(ctx, [...croq(CROQ_PRZOD).map((e) => E('c', e.d)), D('M700 330L800 430'), D('M760 424L800 430L794 390')], '640 170 1200 3200', dol[0]);
    wstaw(ctx, [...croq(CROQ_BIODRO).map((e) => E('c', e.d)), D('M680 330L780 430'), D('M740 424L780 430L774 390')], '600 170 1320 3240', dol[1]);
  },
  // 10. od szkicu do ilustracji
  (ctx) => {
    wstaw(ctx, croq(CROQ_BIODRO).map((e) => E('c', e.d)), '600 170 1320 3240', [A4.m, 240, 1500, 3090]);
    const x = 1720, w = 610, warstwy = ['Kontur', 'Blaski (Ekran)', 'Cienie (Mnożenie)', 'Tekstura (Mnożenie)', 'Kolor', 'Szkic, ukryty', 'Sylwetka, ukryta', 'Tło'];
    napis(ctx, 'Warstwy od góry', x, 330, 44);
    warstwy.forEach((s, i) => {
      const y = 380 + i * 150;
      ctx.save(); ctx.strokeStyle = kolA(TUSZ.linia, 0.45); ctx.lineWidth = 3; ctx.strokeRect(x, y, w, 110); ctx.restore();
      napis(ctx, s, x + 30, y + 70, 40, 'left', 0.7);
    });
  },
];
function arkusz(ctx, n, o) {
  tusz();
  o = o || {};
  ctx.save();
  if (o.skala) ctx.scale(o.skala, o.skala);
  if (!o.przezroczyste) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, A4.w, A4.h); }
  ARKUSZE[n](ctx);
  const L = LEKCJE[n];
  napis(ctx, `Ilustracja modowa, lekcja ${n + 1}: ${L.tytul}. Rysuj na nowej warstwie nad arkuszem.`, A4.m, A4.h - 110, 40, 'left', 0.6);
  ctx.restore();
}
async function arkuszPNG(n, przezroczyste) {
  try { await document.fonts.load('600 40px "Sofia Sans"'); } catch (e) { /* bez fontu też działa */ }
  const c = document.createElement('canvas'); c.width = A4.w; c.height = A4.h;
  arkusz(c.getContext('2d'), n, { przezroczyste });
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/png'));
  c.width = c.height = 0;
  // canvas nie zapisuje rozdzielczości: pHYs 300 dpi, bo opis lekcji obiecuje A4 w 300 dpi
  return blob && window.PngDpi ? window.PngDpi.pngZDpi(blob, DPI) : blob;
}
// PSD z warstwami: [Papier (tylko białe tło)], „Linie pomocnicze” zablokowana, pusta „Rysunek” na wierzchu
async function arkuszPSD(n, przezroczyste) {
  if (!window.PSD) throw new Error('Brak psd.js');
  if (A4.w * A4.h > 16777216) throw new Error('Arkusz za duży dla płótna.');
  try { await document.fonts.load('600 40px "Sofia Sans"'); } catch (e) { /* bez fontu też działa */ }
  const c = document.createElement('canvas'); c.width = A4.w; c.height = A4.h;
  arkusz(c.getContext('2d'), n, { przezroczyste: true });
  const warstwy = [];
  if (!przezroczyste) warstwy.push({ nazwa: 'Papier', kolor: '#ffffff' });
  warstwy.push({ nazwa: 'Linie pomocnicze', canvas: c, zablokowana: true }, { nazwa: 'Rysunek' });
  const blob = window.PSD.zapisz({ width: A4.w, height: A4.h, dpi: DPI, warstwy });
  c.width = c.height = 0;
  return blob;
}
const nazwaArkuszaPsd = (n, przezroczyste) => nazwaArkusza(n, przezroczyste).replace(/\.png$/, '.psd');
const nazwaArkusza = (n, przezroczyste) => `ilustracja-${String(n + 1).padStart(2, '0')}-${LEKCJE[n].id}${przezroczyste ? '-przezroczysty' : ''}.png`;

window.IlustracjaRysunki = { LEKCJE, ATLAS, svg, svgAtlas, arkusz, arkuszPNG, arkuszPSD, nazwaArkusza, nazwaArkuszaPsd, A4 };
})();
