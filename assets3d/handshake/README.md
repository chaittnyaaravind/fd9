# The handshake gears

Source for `apps/web/public/models/handshake.glb` and `handshake-poster.webp`.

1. **Sculta** models the pair: `npx -y sculta-3d@0.5.1 eval --strict --scene --out gears.glb gears.sculta`
   (28-tooth involute spur gears, module 2, 10 mm, 0.09 mm tooth clearance, all parts watertight).
2. **Hullyeah** checks it for the web: `npx -y hullyeah-3d@0.4.0 inspect gears.glb` (~12k verts, 3 materials).
3. **BoneDry** rigs and animates it: `bonedry eval --strict --in gears.glb --out handshake.glb rig.bd`
   (two hinges + a -1:1 `gear_couple`, swept-collision lint clean, 6 s `spin` clip).
4. **Jolteon** renders the reduced-motion / no-WebGL poster: `jolteon eval poster.jolt --backend gpu --out poster.png`
   (path traced, transparent, strict oracle PASS), then `cwebp -q 86 -resize 1200 0 poster.png -o handshake-poster.webp`.
