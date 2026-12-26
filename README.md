# Sri Bhanu Driving School

A standalone React, TypeScript and Three.js site for the school in Greamspet, Chittoor. This project has its own assets and build. It does not depend on the previous site.

## Run locally

Use Node.js 22.12 or later with npm. Open a terminal in the directory containing package.json.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The application needs HTTP to load the 3D model and module files. For a production preview, use the following commands.

```sh
npm test
npm run build
npm run preview
```

The included dist directory contains the tested production files. To view only the release build, you can run the following command from the project root with Python 3 installed.

```sh
python -m http.server 8080 --directory dist
```

Then open [the preview](http://localhost:8080).

## Deploy as a new Vercel project

1. Unzip the project and add its contents to a new Git repository.
2. In Vercel, choose Add New, then Project. Import that repository and give it a new project name, such as sri-bhanu-journey.
3. Choose Vite, with the directory containing package.json as the root. Set the install command to npm ci, the build command to npm run build and the output directory to dist. No environment variables are required.
4. Deploy and review the new URL on a phone and desktop. Keep the existing school domain on the original deployment until you decide to switch.

The site uses root-relative assets. Deploy it at the root of a domain. All JavaScript, fonts, photographs and the vehicle model are served from that origin. WhatsApp, Google Maps and external telephone actions depend on the visitor’s browser and installed applications. Loading the map contacts Google only when a viewer selects the map. Get directions is available separately.

## Explore

- The silent opening runs for approximately 15 seconds. Pause, scrub, skip and replay are available. Start engine enters the course experience. Browsers requesting reduced motion begin at the cockpit.
- Select Explore garage. Drag the vehicle to rotate it, use the zoom controls and switch to the cockpit. Use full screen on a phone to allow unrestricted touch movement. Press Escape or the collapse button to leave.
- Paint changes the simulated finish and operates the doors and headlights. Controls includes signals, hazard lights, seat belt, the visual horn and mirror adjustments.
- Drive selects a gear, shows live speed and RPM, and lets you steer and rev. Gear selection starts the engine and closes the doors. Select N to return to neutral. Weather switches between day and night and controls rain and wipers.
- In the driving lessons section, scroll or select a stop to change lessons. Camera cycles through chase, cockpit and aerial views. The parking manoeuvre is illustrative.
- Use the language selector for English, Telugu, Tamil and Hindi. Instruction is offered in Telugu, English and Tamil. Only language and graphics preferences are stored locally.
- The settings control offers automatic, low, medium, high and ultra detail. Output varies by device. On mobile, the graphics control is also in the menu.

## Update school information

- Edit src/ui.tsx for phone numbers, WhatsApp order and the Google Maps query. The map uses the supplied name and address. A verified Google Business Profile link can replace the search link in the same file.
- Edit src/strings.ts for four-language text. Each entry has a key followed by English, Telugu, Tamil and Hindi. The confirmed 30-day course, one hour per day, is presented as the standard plan. No prices are hard-coded.
- Edit src/School.tsx for the course choices, owner, postal address, statistics, lesson images and booking area. The 1,000+ count is based on information supplied for the school. Recheck this and all contact details before a public launch.
- Student reviews currently link to the school search on Google Maps. To activate the testimonial carousel, add a JSON array of consented reviews to src/reviews.json. Each object needs a name and a quote string. A single entry shows one quote and multiple entries enable navigation. Preserve each review in its original language.
- The images in public/images are AI illustrations. The people are illustrative, including the instructor, and the skyline is fictional. Replace them with approved school photos if available and update the captions.
- Direct booking opens a WhatsApp draft. The visitor chooses whether to send it. The school confirms pricing and availability. The website has no login, database, automatic reservations or payment collection.

## Technical notes

The opening combines cinematic photographs with a real-time 3D shot. The camera follows a curve through the driver's door into an original right-hand-drive Alto-style model. The model is a visual approximation. It is not a factory engineering model or a driving simulator for road instruction.

- src/Scene.tsx controls the shared React Three Fiber canvas, camera paths and vehicle motion.
- src/world.ts builds the moving street and asphalt shader. src/SoftwareRenderer.ts provides a lower-detail depth-buffer renderer using the same 3D meshes on devices without WebGL 2. A photo view is available if the model fails to load.
- src/Hero.tsx, src/Garage.tsx and src/School.tsx hold the primary site sections. src/App.tsx coordinates the scene and navigation.
- public/alto.glb is ready to use. To regenerate it after changing models/alto.mjs, run npm run model, then npm test and npm run build.
- checks/verify.mjs verifies translation rows, model data, articulated controls and local images. npm test also runs the TypeScript compiler.
- Fonts and third-party notices are in public/notices. Review third-party licences as appropriate before redistributing the source.

The production output targets a static web host. The new project has no credentials, account configuration or connection to the existing site's deployment.
