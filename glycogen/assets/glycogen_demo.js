/* GlycoGen Interactive 3D-SNFG & Crystallizing Flows vs. Autoregressive Demo
 * Implements:
 *   1. Exact 74-token atomic IUPAC tokenizer (matching GlycoGen-DFM train.py)
 *   2. Recursive right-to-left IUPAC branched glycan tree parser + 3D layout
 *   3. Official 3D-SNFG WebGL renderer (Thieker et al., Glycobiology 2016) via Three.js
 *      (Blue/Gold Cubes = GlcNAc/GalNAc, Green/Gold Spheres = Man/Gal,
 *       Red Cones = Fuc, Purple Octahedra = Neu5Ac, Orange 3D Stars = Xyl)
 *   4. Synchronized MS/MS spectrum + Conceptual Token-Dot Race / Simplex Bars + 2D-SNFG view
 */
(function () {
  "use strict";

  const TOKEN_RE = /([\(\)\[\]]|a\d-\d|b\d-\d|a\?-\?|b\?-\?|a\d-\?|b\d-\?)/;

  function tokenizeIUPAC(str) {
    return str.split(TOKEN_RE).filter((p) => p && p.trim().length > 0);
  }

  // Official SNFG / 3D-SNFG definitions (Varki et al. 2015; Thieker et al. 2016)
  const SNFG_CATALOG = {
    GlcNAc: { shape: "cube", color: "#1967D2", hex: 0x1967d2, label: "GlcNAc (Blue Cube)" },
    GalNAc: { shape: "cube", color: "#F5B400", hex: 0xf5b400, label: "GalNAc (Yellow Cube)" },
    ManNAc: { shape: "cube", color: "#188038", hex: 0x188038, label: "ManNAc (Green Cube)" },
    Man:    { shape: "sphere", color: "#188038", hex: 0x188038, label: "Man (Green Sphere)" },
    Gal:    { shape: "sphere", color: "#F9AB00", hex: 0xf9ab00, label: "Gal (Yellow Sphere)" },
    Glc:    { shape: "sphere", color: "#1967D2", hex: 0x1967d2, label: "Glc (Blue Sphere)" },
    Fuc:    { shape: "cone", color: "#D93025", hex: 0xd93025, label: "Fuc (Red Cone)" },
    Rha:    { shape: "cone", color: "#188038", hex: 0x188038, label: "Rha (Green Cone)" },
    Neu5Ac: { shape: "octa", color: "#9334E6", hex: 0x9334e6, label: "Neu5Ac (Purple Diamond)" },
    Neu5Gc: { shape: "octa", color: "#64B5F6", hex: 0x64b5f6, label: "Neu5Gc (Light-Blue Diamond)" },
    Xyl:    { shape: "star", color: "#F47920", hex: 0xf47920, label: "Xyl (Orange 3D Star)" },
  };

  function getSNFG(sugarName) {
    return SNFG_CATALOG[sugarName] || { shape: "sphere", color: "#5F6368", hex: 0x5f6368, label: sugarName };
  }

  // 5 Real Biological Glycan Presets with realistic CID MS/MS Fragmentation Spectra
  const PRESETS = [
    {
      id: "biantennary_sialyl",
      shortTitle: "Sialylated Biantennary N-Glycan",
      badge: "49 tokens · 12 sugars",
      subtitle: "Complex human serum N-glycan (A2G2S2F) · Precursor [M+2H]²⁺ / deconvoluted 2369.8 Da",
      iupac: "Neu5Ac(a2-3)Gal(b1-4)GlcNAc(b1-2)Man(a1-3)[Neu5Ac(a2-3)Gal(b1-4)GlcNAc(b1-2)Man(a1-6)]Man(b1-4)GlcNAc(b1-4)[Fuc(a1-6)]GlcNAc",
      precursorMz: 2370,
      cfExitPass: 5,
      cfTotalGrid: 8,
      peaks: [
        { mz: 204.1, rel: 64, kind: "ox", label: "GlcNAc⁺ oxonium (204.1 Da)" },
        { mz: 292.1, rel: 88, kind: "ox", label: "Neu5Ac⁺ oxonium (292.1 Da)" },
        { mz: 366.1, rel: 95, kind: "ox", label: "Hex-HexNAc⁺ LacNAc oxonium (366.1 Da)" },
        { mz: 512.2, rel: 31, kind: "minor", label: "Fuc-Hex-HexNAc⁺ (512.2 Da)" },
        { mz: 657.2, rel: 79, kind: "ox", label: "Neu5Ac-Gal-GlcNAc⁺ antenna B₃ ion (657.2 Da)" },
        { mz: 893.3, rel: 24, kind: "minor", label: "Core Y-fragment (893.3 Da)" },
        { mz: 1055.4, rel: 38, kind: "minor", label: "Trimannosyl core + Fuc (1055.4 Da)" },
        { mz: 1350.5, rel: 44, kind: "key", label: "Y-ion: −2× antenna losses (1350.5 Da)" },
        { mz: 1715.6, rel: 61, kind: "key", label: "Y-ion: −Neu5Ac−Gal−GlcNAc (1715.6 Da)" },
        { mz: 1916.7, rel: 54, kind: "key", label: "Y-ion: −Neu5Ac−Gal (−453 Da → 1916.7 Da)" },
        { mz: 2078.8, rel: 100, kind: "key", label: "Y-ion: −Neu5Ac (−291.1 Da → 2078.8 Da)" },
        { mz: 2223.8, rel: 34, kind: "minor", label: "Y-ion: −Fuc (−146.1 Da → 2223.8 Da)" },
        { mz: 2369.8, rel: 52, kind: "prec", label: "Precursor ion (2369.8 Da)" },
      ],
      losses: [
        { from: 2369.8, to: 2078.8, label: "−291 Neu5Ac", color: "#9334E6" },
        { from: 2078.8, to: 1916.7, label: "−162 Gal", color: "#E37400" },
        { from: 1916.7, to: 1715.6, label: "−203 GlcNAc", color: "#1967D2" },
      ],
    },
    {
      id: "igg_g2f",
      shortTitle: "IgG Antibody N-Glycan (G2F)",
      badge: "41 tokens · 10 sugars",
      subtitle: "Therapeutic monoclonal antibody Fc N-glycan · Precursor 1787.6 Da",
      iupac: "Gal(b1-4)GlcNAc(b1-2)Man(a1-3)[Gal(b1-4)GlcNAc(b1-2)Man(a1-6)]Man(b1-4)GlcNAc(b1-4)[Fuc(a1-6)]GlcNAc",
      precursorMz: 1788,
      cfExitPass: 5,
      cfTotalGrid: 8,
      peaks: [
        { mz: 204.1, rel: 74, kind: "ox", label: "GlcNAc⁺ oxonium (204.1 Da)" },
        { mz: 366.1, rel: 96, kind: "ox", label: "Gal-GlcNAc⁺ B₂ oxonium (366.1 Da)" },
        { mz: 528.2, rel: 44, kind: "ox", label: "Gal-GlcNAc-Man⁺ B₃ ion (528.2 Da)" },
        { mz: 710.3, rel: 27, kind: "minor", label: "GlcNAc₂Fuc core Y₂ (710.3 Da)" },
        { mz: 1058.4, rel: 48, kind: "key", label: "Y-ion: −2× LacNAc arms (1058.4 Da)" },
        { mz: 1260.5, rel: 58, kind: "key", label: "Y-ion: −Gal−GlcNAc−Gal (1260.5 Da)" },
        { mz: 1422.5, rel: 84, kind: "key", label: "Y-ion: −Gal−GlcNAc (−365 Da → 1422.5 Da)" },
        { mz: 1625.6, rel: 100, kind: "key", label: "Y-ion: −Gal (−162.1 Da → 1625.6 Da)" },
        { mz: 1641.6, rel: 39, kind: "minor", label: "Y-ion: −Fuc (−146.1 Da → 1641.6 Da)" },
        { mz: 1787.6, rel: 56, kind: "prec", label: "Precursor [M+H]⁺ (1787.6 Da)" },
      ],
      losses: [
        { from: 1787.6, to: 1625.6, label: "−162 Gal", color: "#E37400" },
        { from: 1625.6, to: 1422.5, label: "−203 GlcNAc", color: "#1967D2" },
      ],
    },
    {
      id: "triantennary",
      shortTitle: "Triantennary Branched N-Glycan",
      badge: "45 tokens · 11 sugars",
      subtitle: "3-arm asymmetric branched N-glycan · Precursor 2006.7 Da",
      iupac: "Gal(b1-4)GlcNAc(b1-2)[Gal(b1-4)GlcNAc(b1-4)]Man(a1-3)[Gal(b1-4)GlcNAc(b1-2)Man(a1-6)]Man(b1-4)GlcNAc(b1-4)GlcNAc",
      precursorMz: 2007,
      cfExitPass: 5,
      cfTotalGrid: 8,
      peaks: [
        { mz: 204.1, rel: 68, kind: "ox", label: "GlcNAc⁺ oxonium (204.1 Da)" },
        { mz: 366.1, rel: 100, kind: "ox", label: "Gal-GlcNAc⁺ B₂ ion (366.1 Da)" },
        { mz: 690.3, rel: 36, kind: "minor", label: "Branched Man(LacNAc)⁺ ion (690.3 Da)" },
        { mz: 893.3, rel: 52, kind: "ox", label: "Di-LacNAc-Man⁺ diagnostic branch ion (893.3 Da)" },
        { mz: 1277.5, rel: 49, kind: "key", label: "Y-ion: −2× LacNAc (1277.5 Da)" },
        { mz: 1641.6, rel: 88, kind: "key", label: "Y-ion: −Gal−GlcNAc (1641.6 Da)" },
        { mz: 1844.7, rel: 92, kind: "key", label: "Y-ion: −Gal (−162.1 Da → 1844.7 Da)" },
        { mz: 2006.7, rel: 54, kind: "prec", label: "Precursor [M+H]⁺ (2006.7 Da)" },
      ],
      losses: [
        { from: 2006.7, to: 1844.7, label: "−162 Gal", color: "#E37400" },
        { from: 1844.7, to: 1641.6, label: "−203 GlcNAc", color: "#1967D2" },
      ],
    },
    {
      id: "slex_oglycan",
      shortTitle: "Sialyl-Lewisˣ O-Glycan",
      badge: "19 tokens · 5 sugars",
      subtitle: "Immune selectin ligand mucin O-glycan · Precursor 1041.4 Da",
      iupac: "Neu5Ac(a2-3)Gal(b1-4)[Fuc(a1-3)]GlcNAc(b1-3)GalNAc",
      precursorMz: 1041,
      cfExitPass: 4,
      cfTotalGrid: 8,
      peaks: [
        { mz: 204.1, rel: 63, kind: "ox", label: "HexNAc⁺ oxonium (204.1 Da)" },
        { mz: 292.1, rel: 86, kind: "ox", label: "Neu5Ac⁺ oxonium (292.1 Da)" },
        { mz: 512.2, rel: 77, kind: "ox", label: "Gal(Fuc)GlcNAc⁺ Lewisˣ B-ion (512.2 Da)" },
        { mz: 588.2, rel: 61, kind: "key", label: "Y-ion: −Neu5Ac−Gal (588.2 Da)" },
        { mz: 750.3, rel: 100, kind: "key", label: "Y-ion: −Neu5Ac (−291.1 Da → 750.3 Da)" },
        { mz: 895.3, rel: 69, kind: "key", label: "Y-ion: −Fuc (−146.1 Da → 895.3 Da)" },
        { mz: 1041.4, rel: 50, kind: "prec", label: "Precursor [M+H]⁺ (1041.4 Da)" },
      ],
      losses: [
        { from: 1041.4, to: 895.3, label: "−146 Fuc", color: "#D93025" },
        { from: 895.3, to: 588.2, label: "−Neu5Ac/Gal", color: "#9334E6" },
      ],
    },
    {
      id: "plant_xylose",
      shortTitle: "Plant Xylosylated N-Glycan",
      badge: "31 tokens · 7 sugars",
      subtitle: "Plant β1-2 Xylose + α1-3 Fucose N-glycan (3D Star Xylose) · Precursor 1211.4 Da",
      iupac: "Man(a1-3)[Man(a1-6)][Xyl(b1-2)]Man(b1-4)GlcNAc(b1-4)[Fuc(a1-3)]GlcNAc",
      precursorMz: 1211,
      cfExitPass: 5,
      cfTotalGrid: 8,
      peaks: [
        { mz: 204.1, rel: 71, kind: "ox", label: "GlcNAc⁺ oxonium (204.1 Da)" },
        { mz: 350.1, rel: 56, kind: "ox", label: "Fuc-GlcNAc⁺ core diagnostic ion (350.1 Da)" },
        { mz: 572.2, rel: 44, kind: "minor", label: "GlcNAc₂Fuc Y₂ ion (572.2 Da)" },
        { mz: 755.3, rel: 58, kind: "key", label: "Y-ion: −2×Man−Xyl (755.3 Da)" },
        { mz: 917.3, rel: 74, kind: "key", label: "Y-ion: −Man−Xyl (917.3 Da)" },
        { mz: 1049.4, rel: 92, kind: "key", label: "Y-ion: −Man (−162.1 Da → 1049.4 Da)" },
        { mz: 1079.4, rel: 100, kind: "key", label: "Y-ion: −Xyl (−132.0 Da → 1079.4 Da)" },
        { mz: 1211.4, rel: 55, kind: "prec", label: "Precursor [M+H]⁺ (1211.4 Da)" },
      ],
      losses: [
        { from: 1211.4, to: 1079.4, label: "−132 Xyl", color: "#F47920" },
      ],
    },
  ];

  // Parse atomic IUPAC tokens into a rooted molecular tree with exact token indices
  function parseIUPACToTree(tokens) {
    const nodes = [];
    function parseChain(start, end, parentId) {
      if (end <= start) return null;
      let idx = end - 1;
      let sugarIdx, linkage, linkToks, remEnd;
      if (parentId !== null) {
        if (tokens[idx] === ")" && idx >= start + 3 && tokens[idx - 2] === "(") {
          linkage = tokens[idx - 1];
          sugarIdx = idx - 3;
          linkToks = [idx - 2, idx - 1, idx];
          remEnd = sugarIdx;
        } else {
          sugarIdx = idx;
          linkage = "";
          linkToks = [];
          remEnd = idx;
        }
      } else {
        sugarIdx = idx;
        linkage = null;
        linkToks = [];
        remEnd = idx;
      }

      const nid = nodes.length;
      nodes.push({
        id: nid,
        sugar: tokens[sugarIdx],
        sugarTok: sugarIdx,
        linkage: linkage,
        linkToks: linkToks,
        parent: parentId,
        children: [],
        depth: parentId === null ? 0 : nodes[parentId].depth + 1,
      });
      if (parentId !== null) {
        nodes[parentId].children.push(nid);
      }

      let cur = remEnd;
      const branches = [];
      while (cur > start && tokens[cur - 1] === "]") {
        let depth = 0;
        const bEnd = cur - 1;
        let k = bEnd;
        while (k >= start) {
          if (tokens[k] === "]") depth++;
          else if (tokens[k] === "[") {
            depth--;
            if (depth === 0) break;
          }
          k--;
        }
        if (k < start) break;
        branches.push([k + 1, bEnd, k, bEnd]);
        cur = k;
      }

      if (cur > start) {
        parseChain(start, cur, nid);
      }
      for (let b = branches.length - 1; b >= 0; b--) {
        const [bs, be] = branches[b];
        parseChain(bs, be, nid);
      }
      return nid;
    }

    parseChain(0, tokens.length, null);
    layoutTree3D(nodes);
    return nodes;
  }

  // Compute organic 3D coordinates (x, y, z) and 2D coordinates (x2d, y2d) for every sugar node
  function layoutTree3D(nodes) {
    if (!nodes.length) return;
    const BOND_LEN = 1.38;

    // Determine whether a node is a short lateral modifier (Fuc / Xyl) vs main antenna branch
    function isSideMod(nd) {
      return (nd.sugar === "Fuc" || nd.sugar === "Xyl") && nd.children.length === 0;
    }

    function subtreeLeaves(nid) {
      const nd = nodes[nid];
      const mainKids = nd.children.filter((cid) => !isSideMod(nodes[cid]));
      if (mainKids.length === 0) return 1;
      return mainKids.reduce((acc, cid) => acc + subtreeLeaves(cid), 0);
    }

    nodes[0].pos3 = [0, 0, 0];
    nodes[0].pos2 = [0, 0];

    function placeChildren(nid, xCenter2D, spanWidth, zBase, dirBiasX) {
      const nd = nodes[nid];
      const px = nd.pos3[0], py = nd.pos3[1], pz = nd.pos3[2];

      const sideKids = nd.children.filter((cid) => isSideMod(nodes[cid]));
      const mainKids = nd.children.filter((cid) => !isSideMod(nodes[cid]));

      // Place lateral modifiers (core Fuc / bisecting Xyl) with rich 3D depth!
      sideKids.forEach((cid, sIdx) => {
        const cnd = nodes[cid];
        if (cnd.sugar === "Xyl") {
          // Xylose sprouts forward in +Z between the two mannose arms!
          cnd.pos3 = [px + 0.15, py + BOND_LEN * 0.72, pz + BOND_LEN * 0.86];
          cnd.pos2 = [nd.pos2[0], nd.pos2[1] + 1.05];
        } else {
          // Fucose sprouts laterally off GlcNAc core with pleasing 3D angle
          const sideSign = px < -0.1 ? -1 : 1;
          cnd.pos3 = [
            px + sideSign * BOND_LEN * 0.92,
            py + BOND_LEN * 0.24,
            pz + (sIdx % 2 === 0 ? 0.52 : -0.52),
          ];
          cnd.pos2 = [nd.pos2[0] + sideSign * 1.15, nd.pos2[1] + 0.18];
        }
      });

      if (mainKids.length === 1) {
        const cid = mainKids[0];
        const cnd = nodes[cid];
        // Slight graceful continuation of branch tilt + subtle Z wave
        const dx = dirBiasX * 0.24;
        const dz = Math.sin((nd.depth + 1) * 1.1) * 0.22 + (zBase * 0.15);
        cnd.pos3 = [px + dx, py + BOND_LEN, pz + dz];
        cnd.pos2 = [xCenter2D + dirBiasX * 0.12, nd.pos2[1] + 1.18];
        placeChildren(cid, cnd.pos2[0], spanWidth, zBase, dirBiasX * 0.7);
      } else if (mainKids.length > 1) {
        // Order arms naturally: a1-3 left, a1-6 right
        mainKids.sort((a, b) => {
          const la = nodes[a].linkage || "";
          const lb = nodes[b].linkage || "";
          return la.localeCompare(lb);
        });
        const totalLeaves = mainKids.reduce((s, cid) => s + subtreeLeaves(cid), 0);
        let cursor = xCenter2D - spanWidth / 2;

        mainKids.forEach((cid, idx) => {
          const cnd = nodes[cid];
          const wFrac = subtreeLeaves(cid) / totalLeaves;
          const childSpan = spanWidth * wFrac;
          const childCx2D = cursor + childSpan / 2;
          cursor += childSpan;

          const relIdx = idx - (mainKids.length - 1) / 2;
          const spreadX = relIdx * Math.max(1.22, spanWidth * 0.42);
          // Give distinct 3D Z-planes to sibling branches so 3D rotation reveals full spatial branching!
          const branchZ = (idx % 2 === 0 ? 0.58 : -0.58) + (mainKids.length === 3 && idx === 1 ? 0.85 : 0);

          cnd.pos3 = [px + spreadX, py + BOND_LEN * 0.92, pz + branchZ];
          cnd.pos2 = [childCx2D, nd.pos2[1] + 1.16];
          placeChildren(cid, childCx2D, Math.max(1.3, childSpan * 0.88), branchZ, Math.sign(spreadX) * 0.55);
        });
      }
    }

    const totalL = Math.max(2, subtreeLeaves(0));
    placeChildren(0, 0, totalL * 1.45, 0, 0);

    // Center bounding box around (0, 0, 0) for camera framing
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
    nodes.forEach((n) => {
      minX = Math.min(minX, n.pos3[0]); maxX = Math.max(maxX, n.pos3[0]);
      minY = Math.min(minY, n.pos3[1]); maxY = Math.max(maxY, n.pos3[1]);
      minZ = Math.min(minZ, n.pos3[2]); maxZ = Math.max(maxZ, n.pos3[2]);
    });
    const cx = 0.5 * (minX + maxX);
    const cy = 0.5 * (minY + maxY);
    const cz = 0.5 * (minZ + maxZ);
    nodes.forEach((n) => {
      n.pos3 = [n.pos3[0] - cx, n.pos3[1] - cy, n.pos3[2] - cz];
    });
  }

  // Deterministic Crystallizing Flows trajectory schedule across passes p = 1..cfExitPass
  // Core motifs & brackets resolve in passes 1-2, main monosaccharides in passes 2-3, fine linkages in passes 4-5!
  function assignCrystallizationSchedule(tokens, exitPass) {
    return tokens.map((tok, i) => {
      const h = ((i * 7 + tok.charCodeAt(0) * 13) % 100) / 100;
      let snapPass;
      if (tok === "(" || tok === ")") {
        snapPass = 1 + Math.floor(h * 2); // passes 1-2
      } else if (tok === "[" || tok === "]") {
        snapPass = 2 + Math.floor(h * 2); // passes 2-3
      } else if (/^[ab]\d-\d/.test(tok)) {
        // Fine glycosidic linkages crystallize last (passes 3..exitPass), matching paper!
        snapPass = Math.min(exitPass, 3 + Math.floor(h * (exitPass - 2)));
      } else {
        // Monosaccharide identities crystallize early-mid (passes 1..exitPass-1)
        snapPass = Math.min(exitPass - 1, 1 + Math.floor(h * (exitPass - 1)));
      }
      snapPass = Math.max(1, Math.min(exitPass, snapPass));
      return {
        index: i,
        token: tok,
        snapPass: snapPass,
        // Continuous crystallization moment in [0.6, exitPass] for silky 60fps interpolation
        snapTime: snapPass - 0.35 + h * 0.32,
      };
    });
  }

  // Build extruded 3D 5-pointed star geometry for Xylose (official 3D-SNFG star!)
  function createStarGeometry(outerR, innerR, depth) {
    const shape = new THREE.Shape();
    const spikes = 5;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const angle = (i * Math.PI) / spikes - Math.PI / 2;
      const x = Math.cos(angle) * r;
      const y = -Math.sin(angle) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: depth,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: 0.045,
      bevelThickness: 0.045,
    });
    geom.center();
    return geom;
  }

  // Build smooth chamfered cube geometry for HexNAc (GlcNAc / GalNAc)
  function createRoundedCubeGeometry(size, radius, segs) {
    const shape = new THREE.Shape();
    const hs = size / 2 - radius;
    shape.moveTo(-hs, -hs - radius);
    shape.lineTo(hs, -hs - radius);
    shape.quadraticCurveTo(hs + radius, -hs - radius, hs + radius, -hs);
    shape.lineTo(hs + radius, hs);
    shape.quadraticCurveTo(hs + radius, hs + radius, hs, hs + radius);
    shape.lineTo(-hs, hs + radius);
    shape.quadraticCurveTo(-hs - radius, hs + radius, -hs - radius, hs);
    shape.lineTo(-hs - radius, -hs);
    shape.quadraticCurveTo(-hs - radius, -hs - radius, -hs, -hs - radius);

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: size - 2 * radius,
      bevelEnabled: true,
      bevelSegments: segs || 4,
      steps: 1,
      bevelSize: radius,
      bevelThickness: radius,
    });
    geom.center();
    return geom;
  }

  // Reusable WebGL 3D-SNFG Scene Controller
  class Glycan3DViewer {
    constructor(canvas, opts) {
      this.canvas = canvas;
      this.opts = Object.assign({ bgHex: 0xf8fafd, autoRotateSpeed: 0.45 }, opts || {});
      this.renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        antialias: true,
        alpha: false,
        preserveDrawingBuffer: true,
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 2, 2));
      this.renderer.setClearColor(this.opts.bgHex, 1);
      if (THREE.SRGBColorSpace) {
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      }

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
      this.camera.position.set(0, 0.4, 11.5);

      // Studio 3-point lighting for glossy ceramic 3D-SNFG shapes
      const amb = new THREE.AmbientLight(0xffffff, 1.35);
      this.scene.add(amb);

      const hemi = new THREE.HemisphereLight(0xffffff, 0xdbe6f6, 0.85);
      hemi.position.set(0, 10, 0);
      this.scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xffffff, 1.55);
      keyLight.position.set(5.5, 8.5, 7.5);
      this.scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0xd0e2ff, 0.75);
      rimLight.position.set(-6.0, 3.0, -5.5);
      this.scene.add(rimLight);

      this.rootGroup = new THREE.Group();
      this.scene.add(this.rootGroup);

      // Shared geometries
      this.geoms = {
        cube: createRoundedCubeGeometry(0.74, 0.09, 4),
        sphere: new THREE.SphereGeometry(0.43, 36, 28),
        cone: new THREE.ConeGeometry(0.43, 0.84, 32),
        octa: new THREE.OctahedronGeometry(0.50, 0),
        star: createStarGeometry(0.48, 0.22, 0.22),
        ghost: new THREE.SphereGeometry(0.32, 20, 16),
      };

      this.nodeObjs = [];
      this.bondObjs = [];
      this.treeSpan = { spanX: 4.5, spanY: 5.0 };
      this.userYaw = -0.28;
      this.userPitch = 0.08;
      this.baseDist = 11.5;
      this.zoomDist = 11.5;
      this.isDragging = false;
      this._bindInteraction();
      this.resize();
    }

    _bindInteraction() {
      let lastX = 0, lastY = 0;
      this.canvas.addEventListener("pointerdown", (e) => {
        this.isDragging = true;
        lastX = e.clientX;
        lastY = e.clientY;
        this.canvas.setPointerCapture(e.pointerId);
      });
      this.canvas.addEventListener("pointermove", (e) => {
        if (!this.isDragging) return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        this.userYaw += dx * 0.011;
        this.userPitch = Math.max(-0.9, Math.min(0.9, this.userPitch + dy * 0.009));
      });
      const stopDrag = () => { this.isDragging = false; };
      this.canvas.addEventListener("pointerup", stopDrag);
      this.canvas.addEventListener("pointercancel", stopDrag);
      this.canvas.addEventListener("wheel", (e) => {
        e.preventDefault();
        this.zoomDist = Math.max(5.5, Math.min(20, this.zoomDist + e.deltaY * 0.008));
      }, { passive: false });
    }

    _computeIdealDist() {
      const vFov = (this.camera.fov * Math.PI) / 180;
      const aspect = Math.max(0.55, this.camera.aspect || 1);
      const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
      const distY = (this.treeSpan.spanY * 0.5) / Math.tan(vFov / 2);
      const distX = (this.treeSpan.spanX * 0.5) / Math.tan(hFov / 2);
      return Math.max(7.5, distY * 1.12, distX * 1.14);
    }

    resize() {
      const rect = this.canvas.parentElement ? this.canvas.parentElement.getBoundingClientRect() : { width: 420, height: 340 };
      const w = Math.max(180, Math.round(rect.width || this.canvas.width || 420));
      const h = Math.max(180, Math.round(rect.height || this.canvas.height || 340));
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      if (this.treeSpan) {
        this.baseDist = this._computeIdealDist();
        this.zoomDist = this.baseDist;
      }
    }

    setTree(nodes) {
      while (this.rootGroup.children.length > 0) {
        this.rootGroup.remove(this.rootGroup.children[0]);
      }
      this.nodeObjs = [];
      this.bondObjs = [];

      // Exact perspective bounding fit across vertical & horizontal FOVs so no residue ever clips!
      let minX = 0, maxX = 0, minY = 0, maxY = 0, minZ = 0, maxZ = 0;
      nodes.forEach((n) => {
        minX = Math.min(minX, n.pos3[0]); maxX = Math.max(maxX, n.pos3[0]);
        minY = Math.min(minY, n.pos3[1]); maxY = Math.max(maxY, n.pos3[1]);
        minZ = Math.min(minZ, n.pos3[2]); maxZ = Math.max(maxZ, n.pos3[2]);
      });
      const horizSpan = Math.hypot(maxX - minX, (maxZ - minZ) * 0.75) + 1.65;
      const vertSpan = (maxY - minY) + 1.75;
      this.treeSpan = { spanX: Math.max(3.2, horizSpan), spanY: Math.max(3.4, vertSpan) };
      this.baseDist = this._computeIdealDist();
      this.zoomDist = this.baseDist;

      // Create 3D-SNFG sugar meshes + frosted ghost placeholders
      nodes.forEach((nd) => {
        const snfg = getSNFG(nd.sugar);
        const holder = new THREE.Group();
        holder.position.set(nd.pos3[0], nd.pos3[1], nd.pos3[2]);

        // Solid glossy 3D-SNFG mesh
        const mat = new THREE.MeshPhysicalMaterial({
          color: snfg.hex,
          roughness: 0.25,
          metalness: 0.04,
          clearcoat: 0.38,
          clearcoatRoughness: 0.22,
        });
        const geom = this.geoms[snfg.shape] || this.geoms.sphere;
        const solidMesh = new THREE.Mesh(geom, mat);

        if (snfg.shape === "octa") {
          solidMesh.scale.set(0.92, 1.16, 0.92);
        } else if (snfg.shape === "cone" && nd.parent !== null) {
          // Point red Fucose cone outward along its glycosidic bond vector!
          const pPos = nodes[nd.parent].pos3;
          const dir = new THREE.Vector3(nd.pos3[0] - pPos[0], nd.pos3[1] - pPos[1], nd.pos3[2] - pPos[2]).normalize();
          solidMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        }

        // Subtle dark outline shell for crisp SNFG legibility on light backgrounds
        const outMat = new THREE.MeshBasicMaterial({
          color: 0x111418,
          side: THREE.BackSide,
        });
        const outline = new THREE.Mesh(geom, outMat);
        outline.scale.copy(solidMesh.scale).multiplyScalar(1.075);
        outline.quaternion.copy(solidMesh.quaternion);

        const solidGroup = new THREE.Group();
        solidGroup.add(solidMesh);
        solidGroup.add(outline);
        solidGroup.scale.setScalar(0.001);
        holder.add(solidGroup);

        // Frosted-glass ghost sphere for uncrystallized simplex state
        const ghostMat = new THREE.MeshPhysicalMaterial({
          color: 0x6ea8fe,
          transparent: true,
          opacity: 0.24,
          roughness: 0.2,
          wireframe: false,
        });
        const ghostMesh = new THREE.Mesh(this.geoms.ghost, ghostMat);

        const wireMat = new THREE.MeshBasicMaterial({
          color: 0x1a73e8,
          wireframe: true,
          transparent: true,
          opacity: 0.28,
        });
        const wireMesh = new THREE.Mesh(this.geoms.ghost, wireMat);
        wireMesh.scale.setScalar(1.08);
        ghostMesh.add(wireMesh);
        holder.add(ghostMesh);

        this.rootGroup.add(holder);
        this.nodeObjs.push({
          nd: nd,
          holder: holder,
          solidGroup: solidGroup,
          ghostMesh: ghostMesh,
          ghostMat: ghostMat,
          wireMat: wireMat,
        });
      });

      // Create 3D glycosidic bond cylinders
      nodes.forEach((nd) => {
        if (nd.parent === null) return;
        const pNd = nodes[nd.parent];
        const pA = new THREE.Vector3(...pNd.pos3);
        const pB = new THREE.Vector3(...nd.pos3);
        const vec = new THREE.Vector3().subVectors(pB, pA);
        const len = vec.length();

        const cylGeom = new THREE.CylinderGeometry(0.082, 0.082, len, 18);
        cylGeom.translate(0, len / 2, 0);

        const solidBondMat = new THREE.MeshStandardMaterial({
          color: 0x2c323a,
          roughness: 0.35,
          metalness: 0.15,
        });
        const solidBond = new THREE.Mesh(cylGeom, solidBondMat);
        solidBond.position.copy(pA);
        solidBond.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vec.clone().normalize());
        solidBond.scale.set(1, 0.001, 1);

        const ghostBondMat = new THREE.MeshBasicMaterial({
          color: 0xaecbfa,
          transparent: true,
          opacity: 0.25,
        });
        const ghostBond = new THREE.Mesh(cylGeom, ghostBondMat);
        ghostBond.position.copy(pA);
        ghostBond.quaternion.copy(solidBond.quaternion);

        this.rootGroup.add(ghostBond);
        this.rootGroup.add(solidBond);
        this.bondObjs.push({
          nd: nd,
          parentNd: pNd,
          solidBond: solidBond,
          ghostBond: ghostBond,
        });
      });
    }

    // Damped spring pop curve for freshly crystallized residues
    _springScale(dt) {
      if (dt <= 0) return 0.001;
      if (dt >= 1.0) return 1.0;
      const s = 1.0 - Math.exp(-6.5 * dt) * Math.cos(9.5 * dt);
      return Math.max(0.001, s);
    }

    // tokenStates[i] = { crystallized: bool, age: float (in passes since snap), prob: float [0..1] }
    updateState(tokenStates, elapsedSec) {
      this.nodeObjs.forEach((obj) => {
        const st = tokenStates[obj.nd.sugarTok] || { crystallized: false, age: 0, prob: 0.1 };
        if (st.crystallized) {
          const sc = this._springScale(Math.min(1.0, st.age * 1.45 + 0.18));
          obj.solidGroup.visible = true;
          obj.solidGroup.scale.setScalar(sc);
          obj.ghostMesh.visible = false;
        } else {
          obj.solidGroup.visible = false;
          obj.ghostMesh.visible = true;
          const pulse = 0.72 + 0.42 * st.prob + 0.05 * Math.sin(elapsedSec * 5.0 + obj.nd.id);
          obj.ghostMesh.scale.setScalar(pulse);
          obj.ghostMat.opacity = 0.14 + 0.34 * st.prob;
          obj.wireMat.opacity = 0.18 + 0.40 * st.prob;
        }
      });

      this.bondObjs.forEach((bObj) => {
        const childSt = tokenStates[bObj.nd.sugarTok] || { crystallized: false, age: 0 };
        const parentSt = tokenStates[bObj.parentNd.sugarTok] || { crystallized: false, age: 0 };
        const linkTokIdx = bObj.nd.linkToks.length >= 2 ? bObj.nd.linkToks[1] : bObj.nd.sugarTok;
        const linkSt = tokenStates[linkTokIdx] || childSt;

        if (childSt.crystallized && parentSt.crystallized && linkSt.crystallized) {
          const grow = Math.min(1.0, Math.min(childSt.age, parentSt.age, linkSt.age) * 2.2 + 0.25);
          bObj.solidBond.visible = true;
          bObj.solidBond.scale.set(1, grow, 1);
          bObj.ghostBond.visible = false;
        } else {
          bObj.solidBond.visible = false;
          bObj.ghostBond.visible = true;
        }
      });

      if (!this.isDragging) {
        this.rootGroup.rotation.y = this.userYaw + Math.sin(elapsedSec * this.opts.autoRotateSpeed) * 0.40;
      } else {
        this.rootGroup.rotation.y = this.userYaw;
      }
      this.rootGroup.rotation.x = this.userPitch;
      this.camera.position.set(0, 0.08, this.zoomDist);
      this.camera.lookAt(0, 0.0, 0);
      this.renderer.render(this.scene, this.camera);
    }
  }

  // Render crisp interactive MS/MS fragmentation spectrum SVG
  function renderSpectrumSVG(svgEl, preset, tooltipEl) {
    const W = 540, H = 216;
    const padL = 42, padR = 20, padT = 38, padB = 32;
    const pw = W - padL - padR;
    const ph = H - padT - padB;
    const mzMin = 140;
    const mzMax = Math.ceil((preset.precursorMz + 120) / 100) * 100;

    const mapX = (mz) => padL + ((mz - mzMin) / (mzMax - mzMin)) * pw;
    const mapY = (rel) => padT + ph - (Math.min(105, rel) / 108) * ph;
    const baseY = padT + ph;

    let html = "";
    // Subtle horizontal gridlines
    [0, 50, 100].forEach((yv) => {
      const y = mapY(yv);
      html += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="${yv === 0 ? "#202124" : "#E8EAED"}" stroke-width="${yv === 0 ? 1.3 : 1}"/>`;
      html += `<text x="${padL - 6}" y="${y + 3.5}" text-anchor="end" font-size="10" fill="#5F6368" font-family="Inter, sans-serif">${yv}%</text>`;
    });
    html += `<line x1="${padL}" y1="${padT - 8}" x2="${padL}" y2="${baseY}" stroke="#202124" stroke-width="1.3"/>`;

    // X ticks
    const step = mzMax > 1800 ? 500 : 250;
    for (let m = Math.ceil(mzMin / step) * step; m <= mzMax - 40; m += step) {
      const x = mapX(m);
      html += `<line x1="${x}" y1="${baseY}" x2="${x}" y2="${baseY + 4}" stroke="#202124" stroke-width="1"/>`;
      html += `<text x="${x}" y="${baseY + 15}" text-anchor="middle" font-size="10" fill="#5F6368" font-family="JetBrains Mono, monospace">${m}</text>`;
    }
    html += `<text x="${padL + pw / 2}" y="${H - 4}" text-anchor="middle" font-size="10.5" font-weight="600" fill="#3C4043" font-family="Inter, sans-serif">Fragment m/z (Da)</text>`;

    // Staggered neutral loss brackets (zero overlap even for tight sequential losses!)
    (preset.losses || []).forEach((ls, lIdx) => {
      const x1 = mapX(ls.to), x2 = mapX(ls.from);
      const yb = 14 + (lIdx % 2) * 15;
      html += `<line x1="${x1}" y1="${yb}" x2="${x2}" y2="${yb}" stroke="${ls.color}" stroke-width="1.5"/>`;
      html += `<line x1="${x1}" y1="${yb - 3}" x2="${x1}" y2="${yb + 3}" stroke="${ls.color}" stroke-width="1.4"/>`;
      html += `<line x1="${x2}" y1="${yb - 3}" x2="${x2}" y2="${yb + 3}" stroke="${ls.color}" stroke-width="1.4"/>`;
      html += `<text x="${0.5 * (x1 + x2)}" y="${yb - 3.5}" text-anchor="middle" font-size="9.2" font-weight="700" fill="${ls.color}" font-family="Inter, sans-serif">${ls.label}</text>`;
    });

    // Peaks
    preset.peaks.forEach((pk, idx) => {
      const x = mapX(pk.mz);
      const y = mapY(pk.rel);
      let col = "#9AA0A6", sw = 1.6, dash = "";
      if (pk.kind === "prec") { col = "#C5221F"; sw = 2.3; dash = 'stroke-dasharray="4,2.5"'; }
      else if (pk.kind === "key") { col = "#174EA6"; sw = 2.5; }
      else if (pk.kind === "ox") { col = "#1A73E8"; sw = 2.1; }

      html += `<g class="spec-peak-hit" data-idx="${idx}" style="cursor:pointer">`;
      html += `<line x1="${x}" y1="${baseY}" x2="${x}" y2="${y}" stroke="transparent" stroke-width="12"/>`;
      html += `<line x1="${x}" y1="${baseY}" x2="${x}" y2="${y}" stroke="${col}" stroke-width="${sw}" ${dash} stroke-linecap="round"/>`;
      if (pk.kind === "prec") {
        html += `<text x="${x - 4}" y="${y - 5}" text-anchor="end" font-size="9.5" font-weight="700" fill="#C5221F">Prec</text>`;
      }
      html += `</g>`;
    });

    svgEl.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svgEl.innerHTML = html;

    if (tooltipEl) {
      svgEl.querySelectorAll(".spec-peak-hit").forEach((g) => {
        g.addEventListener("mouseenter", () => {
          const pk = preset.peaks[Number(g.getAttribute("data-idx"))];
          tooltipEl.textContent = `${pk.label} · Rel. intensity ${pk.rel}%`;
          tooltipEl.style.color = "#174EA6";
        });
      });
    }
  }

  // Render crisp 2D-SNFG vector SVG diagram synchronized with token crystallization states
  function render2DSNFG(svgEl, nodes, tokenStates) {
    if (!nodes.length) return;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    nodes.forEach((n) => {
      minX = Math.min(minX, n.pos2[0]); maxX = Math.max(maxX, n.pos2[0]);
      minY = Math.min(minY, n.pos2[1]); maxY = Math.max(maxY, n.pos2[1]);
    });
    const W = 360, H = 300, pad = 38;
    const spanX = Math.max(2.2, maxX - minX);
    const spanY = Math.max(2.2, maxY - minY);
    const scale = Math.min((W - 2 * pad) / spanX, (H - 2 * pad) / spanY);
    const cx = 0.5 * (minX + maxX), cy = 0.5 * (minY + maxY);
    const mapX = (x) => W / 2 + (x - cx) * scale;
    const mapY = (y) => H / 2 - (y - cy) * scale;

    let html = "";
    // Bonds
    nodes.forEach((n) => {
      if (n.parent === null) return;
      const p = nodes[n.parent];
      const x1 = mapX(p.pos2[0]), y1 = mapY(p.pos2[1]);
      const x2 = mapX(n.pos2[0]), y2 = mapY(n.pos2[1]);
      const cSt = tokenStates[n.sugarTok] || { crystallized: false };
      const pSt = tokenStates[p.sugarTok] || { crystallized: false };
      const active = cSt.crystallized && pSt.crystallized;
      html += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${active ? "#202124" : "#AECBFA"}" stroke-width="${active ? 2.4 : 1.6}" ${active ? "" : 'stroke-dasharray="4,3"'}/>`;
      if (n.linkage && active) {
        const isLeftFork = x2 < x1 - 6;
        const lx = isLeftFork ? 0.5 * (x1 + x2) - 7 : 0.5 * (x1 + x2) + 8;
        const anchor = isLeftFork ? "end" : "start";
        html += `<text x="${lx}" y="${0.5 * (y1 + y2) + 3}" text-anchor="${anchor}" font-size="9.5" font-weight="600" fill="#5F6368" font-family="Inter, sans-serif">${n.linkage}</text>`;
      }
    });

    // SNFG Shapes
    nodes.forEach((n) => {
      const x = mapX(n.pos2[0]), y = mapY(n.pos2[1]);
      const snfg = getSNFG(n.sugar);
      const st = tokenStates[n.sugarTok] || { crystallized: false, prob: 0.1 };
      const fill = st.crystallized ? snfg.color : "#E8F0FE";
      const stroke = st.crystallized ? "#111418" : "#1A73E8";
      const op = st.crystallized ? 1.0 : (0.35 + 0.45 * st.prob);
      const r = 11.5;

      html += `<g opacity="${op.toFixed(2)}">`;
      if (snfg.shape === "cube") {
        html += `<rect x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" rx="2.5" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/>`;
      } else if (snfg.shape === "octa") {
        html += `<polygon points="${x},${y - r * 1.2} ${x + r * 1.2},${y} ${x},${y + r * 1.2} ${x - r * 1.2},${y}" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/>`;
      } else if (snfg.shape === "cone") {
        html += `<polygon points="${x},${y - r * 1.15} ${x + r * 1.1},${y + r * 0.95} ${x - r * 1.1},${y + r * 0.95}" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/>`;
      } else if (snfg.shape === "star") {
        let pts = [];
        for (let i = 0; i < 10; i++) {
          const rr = i % 2 === 0 ? r * 1.22 : r * 0.54;
          const a = (i * Math.PI) / 5 - Math.PI / 2;
          pts.push(`${(x + Math.cos(a) * rr).toFixed(1)},${(y + Math.sin(a) * rr).toFixed(1)}`);
        }
        html += `<polygon points="${pts.join(" ")}" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>`;
      } else {
        html += `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/>`;
      }
      html += `</g>`;
    });

    svgEl.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svgEl.innerHTML = html;
  }

  // Initialize main Interactive App on website/index.html
  function initInteractiveDemo() {
    const root = document.getElementById("glycogen-live-app");
    if (!root || typeof THREE === "undefined") return;

    const presetTabsEl = document.getElementById("demo-preset-tabs");
    const customInput = document.getElementById("demo-custom-iupac");
    const customBtn = document.getElementById("demo-apply-iupac");
    const specSvg = document.getElementById("demo-spectrum-svg");
    const specSub = document.getElementById("demo-spectrum-sub");
    const specTip = document.getElementById("demo-spectrum-tip");

    const cfTrackEl = document.getElementById("demo-cf-track");
    const arTrackEl = document.getElementById("demo-ar-track");
    const cfBadgeEl = document.getElementById("demo-cf-badge");
    const arBadgeEl = document.getElementById("demo-ar-badge");
    const passCounterEl = document.getElementById("demo-pass-counter");
    const scrubber = document.getElementById("demo-pass-scrubber");

    const btnPlay = document.getElementById("demo-btn-play");
    const btnReplay = document.getElementById("demo-btn-replay");
    const modeDotsBtn = document.getElementById("demo-mode-dots");
    const modeBarsBtn = document.getElementById("demo-mode-bars");
    const view3DRaceBtn = document.getElementById("demo-view-3drace");
    const view3DSingleBtn = document.getElementById("demo-view-3dsingle");
    const view2DBtn = document.getElementById("demo-view-2d");
    const speedSelect = document.getElementById("demo-speed-select");

    const wrap3DCF = document.getElementById("demo-3d-cf-wrap");
    const wrap3DAR = document.getElementById("demo-3d-ar-wrap");
    const wrap2D = document.getElementById("demo-2d-wrap");
    const stage3DGrid = document.getElementById("demo-3d-grid");
    const svg2DCF = document.getElementById("demo-2d-cf-svg");
    const svg2DAR = document.getElementById("demo-2d-ar-svg");

    const viewerCF = new Glycan3DViewer(document.getElementById("demo-canvas-cf"), { bgHex: 0xf6f9fe });
    const viewerAR = new Glycan3DViewer(document.getElementById("demo-canvas-ar"), { bgHex: 0xf9fafb });

    let activePreset = PRESETS[0];
    let tokens = [];
    let treeNodes = [];
    let cfSchedule = [];
    let maxPasses = 49;

    let tokenMode = "dots"; // 'dots' | 'bars'
    let structMode = "3drace"; // '3drace' | '3dsingle' | '2d'
    let currentPass = 0.0; // continuous forward-pass clock [0 .. maxPasses]
    let isPlaying = true;
    let speedMult = 1.0;
    let lastFrameTs = performance.now();
    let startTs = performance.now();

    function buildPresetTabs() {
      presetTabsEl.innerHTML = "";
      PRESETS.forEach((pr) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "demo-preset-pill" + (pr.id === activePreset.id ? " active" : "");
        b.innerHTML = `<span>${pr.shortTitle}</span><small>${pr.badge}</small>`;
        b.addEventListener("click", () => loadGlycan(pr, pr.iupac));
        presetTabsEl.appendChild(b);
      });
    }

    function loadGlycan(presetObj, iupacStr) {
      activePreset = presetObj;
      buildPresetTabs();
      if (customInput) customInput.value = iupacStr;

      tokens = tokenizeIUPAC(iupacStr);
      treeNodes = parseIUPACToTree(tokens);
      const exitP = presetObj.cfExitPass || 5;
      cfSchedule = assignCrystallizationSchedule(tokens, exitP);
      maxPasses = Math.max(tokens.length, exitP + 2);

      scrubber.max = String(maxPasses);
      scrubber.step = "0.1";

      specSub.textContent = presetObj.subtitle;
      specTip.textContent = "Hover any fragment peak to inspect diagnostic ion & neutral loss";
      renderSpectrumSVG(specSvg, presetObj, specTip);

      viewerCF.setTree(treeNodes);
      viewerAR.setTree(treeNodes);
      buildTokenDOM();

      currentPass = 0.0;
      isPlaying = true;
      updatePlayButton();
    }

    function tokenCategoryColor(tok) {
      if (SNFG_CATALOG[tok]) return SNFG_CATALOG[tok].color;
      if (tok === "[" || tok === "]") return "#137333";
      if (/^[ab]/.test(tok)) return "#174EA6";
      return "#5F6368";
    }

    function buildTokenDOM() {
      cfTrackEl.innerHTML = "";
      arTrackEl.innerHTML = "";
      cfTrackEl.className = tokenMode === "dots" ? "token-dots-wrap" : "token-bars-wrap";
      arTrackEl.className = tokenMode === "dots" ? "token-dots-wrap" : "token-bars-wrap";

      tokens.forEach((tok, idx) => {
        if (tokenMode === "dots") {
          const d1 = document.createElement("div");
          d1.className = "tok-dot";
          d1.title = `x_${idx + 1}: ${tok} (crystallizes pass ${cfSchedule[idx].snapPass})`;
          d1.innerHTML = `<span class="dot-lbl">${tok.length <= 4 ? tok : tok.slice(0, 3)}</span>`;
          cfTrackEl.appendChild(d1);

          const d2 = document.createElement("div");
          d2.className = "tok-dot";
          d2.title = `x_${idx + 1}: ${tok} (AR pass ${idx + 1})`;
          d2.innerHTML = `<span class="dot-lbl">${tok.length <= 4 ? tok : tok.slice(0, 3)}</span>`;
          arTrackEl.appendChild(d2);
        } else {
          const b1 = document.createElement("div");
          b1.className = "tok-pill-bar";
          b1.innerHTML = `<span class="tp-txt">&lt;m&gt;</span><div class="tp-meter"><div class="tp-fill"></div></div>`;
          cfTrackEl.appendChild(b1);

          const b2 = document.createElement("div");
          b2.className = "tok-pill-bar";
          b2.innerHTML = `<span class="tp-txt">···</span><div class="tp-meter"><div class="tp-fill"></div></div>`;
          arTrackEl.appendChild(b2);
        }
      });
    }

    function computeStates(passClock) {
      const exitP = activePreset.cfExitPass || 5;
      const cfStates = [];
      const arStates = [];
      let cfDone = 0;
      let arDone = 0;

      for (let i = 0; i < tokens.length; i++) {
        const sch = cfSchedule[i];
        const isCfCryst = passClock >= sch.snapTime;
        if (isCfCryst) cfDone++;
        const cfProb = isCfCryst ? 1.0 : Math.max(0.08, Math.min(0.94, passClock / Math.max(0.5, sch.snapTime)));
        cfStates.push({
          crystallized: isCfCryst,
          age: isCfCryst ? passClock - sch.snapTime : 0,
          prob: cfProb,
        });

        // Autoregressive generates 1 token per sequential forward pass (left-to-right: i = 0 .. L-1)
        const arSnap = i + 1.0;
        const isArDone = passClock >= arSnap;
        if (isArDone) arDone++;
        const isArActive = !isArDone && passClock >= arSnap - 1.0;
        arStates.push({
          crystallized: isArDone,
          age: isArDone ? passClock - arSnap : 0,
          prob: isArDone ? 1.0 : (isArActive ? (passClock - (arSnap - 1.0)) : 0.04),
          activeCursor: isArActive,
        });
      }
      return { cfStates, arStates, cfDone, arDone, cfFinished: passClock >= exitP };
    }

    function updateTracksDOM(st) {
      const cfKids = cfTrackEl.children;
      const arKids = arTrackEl.children;

      for (let i = 0; i < tokens.length; i++) {
        const tok = tokens[i];
        const catCol = tokenCategoryColor(tok);
        const cfs = st.cfStates[i];
        const ars = st.arStates[i];

        if (tokenMode === "dots") {
          const el1 = cfKids[i];
          if (cfs.crystallized) {
            el1.style.background = catCol;
            el1.style.borderColor = "#111418";
            el1.style.color = "#FFFFFF";
            el1.style.transform = cfs.age < 0.45 ? "scale(1.16)" : "scale(1)";
          } else {
            const alpha = (0.14 + 0.55 * cfs.prob).toFixed(2);
            el1.style.background = `rgba(26, 115, 232, ${alpha})`;
            el1.style.borderColor = "#93BBF8";
            el1.style.color = "transparent";
            el1.style.transform = "scale(0.92)";
          }

          const el2 = arKids[i];
          if (ars.crystallized) {
            el2.style.background = catCol;
            el2.style.borderColor = "#111418";
            el2.style.color = "#FFFFFF";
            el2.style.transform = "scale(1)";
          } else if (ars.activeCursor) {
            el2.style.background = "#FEF7E0";
            el2.style.borderColor = "#E37400";
            el2.style.color = "#B06000";
            el2.style.transform = "scale(1.14)";
          } else {
            el2.style.background = "#F1F3F4";
            el2.style.borderColor = "#DADCE0";
            el2.style.color = "transparent";
            el2.style.transform = "scale(0.88)";
          }
        } else {
          const el1 = cfKids[i];
          const txt1 = el1.querySelector(".tp-txt");
          const fill1 = el1.querySelector(".tp-fill");
          if (cfs.crystallized) {
            el1.style.background = "#E8F0FE";
            el1.style.borderColor = catCol;
            txt1.textContent = tok;
            txt1.style.color = catCol;
            fill1.style.width = "100%";
            fill1.style.background = catCol;
          } else {
            el1.style.background = "#FFFFFF";
            el1.style.borderColor = "#AECBFA";
            txt1.textContent = "<m>";
            txt1.style.color = "#5F6368";
            fill1.style.width = `${Math.round(cfs.prob * 100)}%`;
            fill1.style.background = "#1A73E8";
          }

          const el2 = arKids[i];
          const txt2 = el2.querySelector(".tp-txt");
          const fill2 = el2.querySelector(".tp-fill");
          if (ars.crystallized) {
            el2.style.background = "#FEF7E0";
            el2.style.borderColor = "#E37400";
            txt2.textContent = tok;
            txt2.style.color = "#202124";
            fill2.style.width = "100%";
            fill2.style.background = "#E37400";
          } else if (ars.activeCursor) {
            el2.style.background = "#FFF8E1";
            el2.style.borderColor = "#E37400";
            txt2.textContent = "···";
            txt2.style.color = "#E37400";
            fill2.style.width = `${Math.round(ars.prob * 100)}%`;
            fill2.style.background = "#E37400";
          } else {
            el2.style.background = "#F8F9FA";
            el2.style.borderColor = "#E0E4E9";
            txt2.textContent = "·";
            txt2.style.color = "#9AA0A6";
            fill2.style.width = "0%";
          }
        }
      }

      const exitP = activePreset.cfExitPass || 5;
      const intPass = Math.min(maxPasses, Math.floor(currentPass));
      passCounterEl.textContent = `Forward Pass ${intPass} / ${tokens.length}`;

      if (st.cfFinished) {
        cfBadgeEl.textContent = `✓ Early Exit at Pass ${exitP} · ${tokens.length}/${tokens.length} tokens · 14×–61× faster`;
        cfBadgeEl.className = "race-status-badge done-blue";
      } else {
        cfBadgeEl.textContent = `Parallel simplex · ${st.cfDone}/${tokens.length} crystallized`;
        cfBadgeEl.className = "race-status-badge active-blue";
      }

      if (st.arDone >= tokens.length) {
        arBadgeEl.textContent = `Done after ${tokens.length} sequential passes (183 ms online)`;
        arBadgeEl.className = "race-status-badge done-amber";
      } else {
        const pct = Math.round((st.arDone / tokens.length) * 100);
        arBadgeEl.textContent = `Step ${st.arDone}/${tokens.length} (${pct}% · 1 token/pass)`;
        arBadgeEl.className = "race-status-badge active-amber";
      }
    }

    function updatePlayButton() {
      btnPlay.innerHTML = isPlaying ? "&#10074;&#10074; Pause" : "&#9654; Play Race";
    }

    function setStructViewMode(mode) {
      structMode = mode;
      view3DRaceBtn.classList.toggle("active", mode === "3drace");
      view3DSingleBtn.classList.toggle("active", mode === "3dsingle");
      view2DBtn.classList.toggle("active", mode === "2d");

      if (mode === "2d") {
        stage3DGrid.style.display = "none";
        wrap2D.style.display = "grid";
      } else {
        wrap2D.style.display = "none";
        stage3DGrid.style.display = "grid";
        if (mode === "3dsingle") {
          stage3DGrid.style.gridTemplateColumns = "1fr";
          wrap3DAR.style.display = "none";
          wrap3DCF.style.display = "flex";
        } else {
          stage3DGrid.style.gridTemplateColumns = "";
          wrap3DCF.style.display = "flex";
          wrap3DAR.style.display = "flex";
        }
        requestAnimationFrame(() => {
          viewerCF.resize();
          viewerAR.resize();
        });
      }
    }

    btnPlay.addEventListener("click", () => {
      if (!isPlaying && currentPass >= maxPasses - 0.1) {
        currentPass = 0.0;
      }
      isPlaying = !isPlaying;
      updatePlayButton();
    });

    btnReplay.addEventListener("click", () => {
      currentPass = 0.0;
      isPlaying = true;
      updatePlayButton();
    });

    scrubber.addEventListener("input", () => {
      currentPass = parseFloat(scrubber.value);
      isPlaying = false;
      updatePlayButton();
    });

    speedSelect.addEventListener("change", () => {
      speedMult = parseFloat(speedSelect.value) || 1.0;
    });

    modeDotsBtn.addEventListener("click", () => {
      tokenMode = "dots";
      modeDotsBtn.classList.add("active");
      modeBarsBtn.classList.remove("active");
      buildTokenDOM();
    });

    modeBarsBtn.addEventListener("click", () => {
      tokenMode = "bars";
      modeBarsBtn.classList.add("active");
      modeDotsBtn.classList.remove("active");
      buildTokenDOM();
    });

    view3DRaceBtn.addEventListener("click", () => setStructViewMode("3drace"));
    view3DSingleBtn.addEventListener("click", () => setStructViewMode("3dsingle"));
    view2DBtn.addEventListener("click", () => setStructViewMode("2d"));

    if (customBtn && customInput) {
      customBtn.addEventListener("click", () => {
        const val = customInput.value.trim();
        if (!val) return;
        const customToks = tokenizeIUPAC(val);
        if (customToks.length < 1) return;
        loadGlycan(
          {
            id: "custom",
            shortTitle: "Custom IUPAC Glycan",
            badge: `${customToks.length} tokens`,
            subtitle: `Custom user IUPAC sequence (${customToks.length} atomic tokens)`,
            iupac: val,
            precursorMz: activePreset.precursorMz,
            cfExitPass: 5,
            peaks: activePreset.peaks,
            losses: activePreset.losses,
          },
          val
        );
      });
    }

    window.addEventListener("resize", () => {
      viewerCF.resize();
      viewerAR.resize();
    });

    function tick(now) {
      const dt = Math.min(0.08, (now - lastFrameTs) / 1000);
      lastFrameTs = now;
      const elapsed = (now - startTs) / 1000;

      if (isPlaying) {
        // Smooth pacing: passes 0..6 run at comfortable 2.8 passes/sec so user clearly sees simplex crystallization,
        // then passes 6..L run at 5.2 passes/sec to show AR plodding through the remaining tokens!
        const baseRate = currentPass < 6.2 ? 2.6 : 5.4;
        currentPass += dt * baseRate * speedMult;
        if (currentPass >= maxPasses + 4.5) {
          currentPass = 0.0; // seamless auto-loop
        }
        scrubber.value = String(Math.min(maxPasses, currentPass).toFixed(1));
      }

      const clampedPass = Math.min(maxPasses, currentPass);
      const st = computeStates(clampedPass);
      updateTracksDOM(st);

      if (structMode === "2d") {
        render2DSNFG(svg2DCF, treeNodes, st.cfStates);
        render2DSNFG(svg2DAR, treeNodes, st.arStates);
      } else {
        viewerCF.updateState(st.cfStates, elapsed);
        if (structMode === "3drace") {
          viewerAR.updateState(st.arStates, elapsed);
        }
      }

      requestAnimationFrame(tick);
    }

    loadGlycan(PRESETS[0], PRESETS[0].iupac);
    setStructViewMode("3drace");
    requestAnimationFrame(tick);
  }

  // Export reusable primitives on window.GlycoGenViz so our 1080p60 video stages reuse the exact same engine!
  window.GlycoGenViz = {
    PRESETS,
    SNFG_CATALOG,
    tokenizeIUPAC,
    parseIUPACToTree,
    assignCrystallizationSchedule,
    Glycan3DViewer,
    renderSpectrumSVG,
    render2DSNFG,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initInteractiveDemo);
  } else {
    initInteractiveDemo();
  }
})();
