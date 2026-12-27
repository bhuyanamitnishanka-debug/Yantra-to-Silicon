# Engineering Methods, Assumptions & Verification Scope

This document describes the engineering meaning and limits of the browser-based CAD/CAM outputs. It is intended to make assumptions visible and reproducible, not to certify a design for manufacture.

## 1. Units and coordinate conventions

- Parametric linear dimensions are expressed in millimetres (mm).
- CAD mesh coordinates are interpreted as millimetres by the project workflow.
- Computed mesh volume is reported in cubic centimetres (cm³).
- Brass mass is reported in grams (g); foundry gross pour estimates include the configured sprue/riser allowance.
- Angles are displayed in degrees (°).
- CNC generators emit metric setup code (G21) where included by the selected generator. Confirm the target controller's interpretation and modal state independently.

The current viewer is a custom Canvas 2D orthographic triangle renderer. It supports visual rotation, zoom, pan and component visibility; it is not a WebGL/Three.js scene, a precision CAD kernel, or a substitute for inspecting the exported mesh in a manufacturing application.

## 2. Gear geometry

The calculator calls the same `computeGearSpec` function used by the current CAD kernel so the displayed values track the project's generated geometry.

For the nominal module \(m\), tooth count \(z\), and the active scale factor \(s\):

- Effective module: \(m_e = m s\).
- Pitch diameter: \(d = m_e z\).
- Outside diameter: \(d_a = m_e(z + 2)\) under the current addendum convention.
- The displayed root/dedendum diameter is the kernel value, which includes a minimum bore-clearance floor. It is therefore not always equal to the textbook full-depth reference \(m_e(z - 2.5)\).
- For two compatible external spur gears, centre distance is \(a = m_e(z_1 + z_2)/2\).

The mating-gear calculation assumes equal effective module and pressure angle, external spur gears, no profile shift, and no backlash allowance. It does not calculate tooth strength, contact stress, deflection, wear, lubrication, bearing loads, or a rated service life.

## 3. Shrinkage and material assumptions

The current brass shrinkage control applies the project scale factor 1.02 to the applicable geometry. This is a configurable design allowance, not a measured contraction factor for a specific alloy, foundry, mould, casting orientation, or cooling cycle. Validate it against foundry process data and a physical test coupon.

Foundry mass estimates use the project density assumption of 8.50 g/cm³ and a 15% gross-pour allowance for sprue/riser material. Actual density and casting yield depend on alloy composition, temperature, porosity, gating, riser design, and process control. Do not treat these estimates as a purchase order or production charge sheet without verification.

## 4. Export inspection

### Binary STL

The inspector reads the actual generated binary buffer, checks the 84-byte header/count prefix and the expected record size \(84 + 50N\), reads stored vertex coordinates, calculates an axis-aligned bounding box, and flags near-zero-area facets using a small numerical threshold.

These checks do not prove a closed/watertight shell, consistent winding, manifold topology, correct normals, scale calibration, or dimensional conformity. Use a dedicated mesh repair/analysis tool and inspect the mesh in the target CAM application before manufacture.

### SVG

The inspector parses the generated source as XML and reports root element, namespace, viewBox, dimensions, element counts, path/circle counts, and UTF-8 source size. XML parsing is not a dimensional inspection. Confirm the document's units, viewBox, scale, stroke interpretation, cutter compensation, and print/export settings in the downstream application.

### CNC NC / G-code

The inspector reports program line count and checks for selected setup, spindle, and end-code markers. These are syntax-level indicators only. They do not validate controller dialect, coordinate system, tool offsets, cutter compensation, workholding, feeds/speeds, safe Z, travel limits, rotary-axis conventions, post-processor correctness, or collision-free motion.

Never run generated toolpaths directly on a machine without independent review, CAM simulation, dry run, work-offset verification, and a controlled prove-out by a qualified operator.

## 5. Tolerances and manufacturing readiness

The current application does not define a complete GD&T scheme, fit class, surface finish, machining allowance, casting allowance by feature, process capability, inspection plan, or uncertainty budget. Mesh tessellation resolution is not a manufacturing tolerance. No dimensional tolerance should be inferred from the number of triangles or from a visually smooth viewport.

Before a production release, define at minimum:
- Datum reference frame and critical dimensions.
- Geometric tolerances, fits, surface finish, and measurement method.
- Material specification and verified material condition.
- Casting/machining allowances and process-specific shrinkage.
- Tool, fixture, stock, workholding, controller, and post-processor details.
- Inspection acceptance criteria and traceable measurement records.

## 6. Reproducibility

The downloadable JSON report records:
- UTC generation timestamp and report schema version.
- Current CAD parameter snapshot.
- Gear calculator values and mating tooth count.
- Existing CAD/CAM integrity audit result.
- Part manifest, triangle counts, expected binary STL sizes, volumes, and brass estimates.
- Software/rendering context, assumptions, and explicit limitations.

For repeatability, retain the report alongside the exported artifacts and record the repository commit, browser version, downstream CAD/CAM software version, machine/controller, post-processor, material batch, and calibration status. The current report does not automatically capture those external production details.

## 7. What the validation status means

A passed software audit means only that the listed software checks passed for the generated data at that moment. It is not engineering approval, a material test certificate, a safety assessment, a machine-ready release, or certification to a design/manufacturing standard. Engineering responsibility remains with the designer, reviewer, foundry, CAM programmer, and machine operator.
