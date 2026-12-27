export const PAGES = {
  home: `col
  h "Pages made of plain text"
  t "Every page here is a few lines of COSM. Open Source, change a line, and the page updates as you type."
  link cosm://checkin "Doctor's check-in" "A short form that keeps your answers while it is edited"
  link cosm://os "COSM OS" "A desktop whose windows hold the other pages"
  link cosm://3d "3D Studio" "Three solids, live controls, one canvas pixel per screen pixel"
  link cosm://bench "Benchmarks" "Size and speed against HTML and React, measured in this tab"
  link cosm://broken "A broken page" "One mistake stops this page and nothing else"
`,
  checkin: `col
  h "Check in for your visit"
  t "Take your time. The front desk can change anything later."
  row
    m "With" "Dr. Reyes"
    m "Today at" "10:30"
    m "Room" "4"
  field #name "Your name" "First and last" need
  pick #reason "Reason for visit" "Checkup" "Follow-up" "Something new"
  tgl #meds "I take medicine every day"
  when #meds "Thank you. The nurse will go through the list with you."
  tgl #allergies "I have allergies"
  field #note "Anything you'd like the doctor to know" "Optional"
  btn #checkin "Check in" primary
  when #checkin "You're checked in. Have a seat and we'll call your name."
  t "This is a sample. Nothing you enter leaves this tab."
`,
  bench: `col
  h "COSM against HTML and React"
  t "Measured in this tab. The HTML and React versions are generated from the same page. Their CSS and scripts are not counted, and neither is the COSM parser."
  bench #run
`,
  '3d': `col
  row
    h "3D Studio"
    tgl #spin "Spin" on
    tgl #wire "Wireframe"
  s3d #view
  pick #shape "Shape" "Shift mark" "Torus" "Terrain" first
  row
    sld #zoom "Zoom" 0.5..2 1
    sld #depth "Depth" 0.2..3 1
    sld #speed "Speed" 0..4 1
  t "Drag to turn it, or focus it and use the arrow keys."
`,
  os: `col
  desk #desktop
    win #welcome "Welcome" 16 16 330 276
      h "A desktop made of COSM"
      t "Drag a window by its title. Each one holds the same lines any page can use."
      link cosm://3d "3D Studio" "Open it as a full page"
    win #control "Studio controls" 16 308 330 356
      tgl #spin "Spin" on
      tgl #wire "Wireframe"
      pick #shape "Shape" "Shift mark" "Torus" "Terrain" first
      sld #zoom "Zoom" 0.5..2 1
    win #studio "3D Studio" 362 16 450 648
      s3d #view
    win #visit "Check-in" 828 16 356 648
      page #form cosm://checkin
`,
  broken: `col
  h "This heading never appears"
  row
    m "Status" "Unclosed
    btn #retry "Retry"
`,
};

// [bytes, o200k tokens] of each page as COSM, HTML and React.
export const TOKENS = {
  home: [[590, 153], [882, 246], [936, 269]],
  checkin: [[672, 199], [1602, 445], [1758, 510]],
  bench: [[212, 53], [305, 80], [331, 91]],
  '3d': [[306, 127], [1191, 350], [1365, 410]],
  os: [[569, 197], [1661, 483], [1943, 569]],
};

export const SITES = [
  { name: 'home', title: 'Home', note: 'directory start' },
  { name: 'checkin', title: "Doctor's check-in", note: 'form visit' },
  { name: 'os', title: 'COSM OS', note: 'desktop windows' },
  { name: '3d', title: '3D Studio', note: 'canvas viewport solid' },
  { name: 'bench', title: 'Benchmarks', note: 'html react size tokens speed' },
  { name: 'broken', title: 'A broken page', note: 'fail-stop malformed' },
];
