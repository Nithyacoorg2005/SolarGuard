# SolarGuard

SolarGuard is an AI-based solar-panel inspection dashboard. It supports live camera capture, image uploads, weather and GPS context, AI fault classification, Grad-CAM explanations, cleaning recommendations, inspection history, schedules, notifications, and Supabase authentication.

## Features

- User sign-up, sign-in, profile, and password reset through Supabase Auth
- Live image capture with a browser camera or a DroidCam virtual camera
- Alternative image upload workflow
- Optional Wi-Fi camera relay for a phone MJPEG stream
- MobileNetV3 image classification through a FastAPI service
- Confidence values and per-class predictions
- Grad-CAM heatmap output
- GPS and Open-Meteo weather context
- Cleaning-versus-maintenance recommendations
- Dashboard statistics and inspection history
- Manual and scheduled inspections
- Supabase-backed inspection and schedule records

## Architecture

```text
Phone / browser camera
        |
        | captured JPEG or uploaded image
        v
React + TypeScript (Vite)
        |
        +--> FastAPI ML service --> MobileNetV3 + Grad-CAM
        |
        +--> Supabase Auth and PostgreSQL
        |
        +--> Browser geolocation + Open-Meteo weather API
        |
        v
Inspection history and dashboard
```

For a phone connected over Wi-Fi, the optional relay adds:

```text
Phone DroidCam stream -> camera_publisher.py -> FastAPI WebSocket relay
                                                   |
                                                   v
                                      React camera viewer/capture
```

## Technology Stack

### Frontend

- React 18
- TypeScript
- Vite
- Tailwind CSS
- Lucide React
- Supabase JavaScript client

### AI service

- Python 3.11 or 3.12
- FastAPI and Uvicorn
- PyTorch and Torchvision
- MobileNetV3
- Grad-CAM
- Pillow and OpenCV
- WebSockets

### Data and services

- Supabase Auth
- Supabase PostgreSQL
- Supabase Row Level Security
- Open-Meteo weather API
- Browser Geolocation API

## Project Structure

```text
SolarGuard/
├── src/
│   ├── components/          # Dashboard, camera, history, auth, schedule, and details
│   ├── lib/
│   │   ├── authContext.tsx  # Supabase authentication state
│   │   ├── cameraStream.ts  # Wi-Fi camera WebSocket viewer
│   │   ├── cleaningDecision.ts
│   │   ├── gradcam.ts
│   │   ├── inspectionApi.ts
│   │   ├── modelAdapter.ts
│   │   ├── supabase.ts
│   │   └── weatherApi.ts
│   ├── types/
│   └── App.tsx
├── ml_service/
│   ├── app.py               # FastAPI predict, health, and camera relay endpoints
│   ├── camera_publisher.py  # Publishes a DroidCam stream
│   ├── train.py             # Model training
│   ├── services/gradcam.py
│   └── models/              # Generated model checkpoint directory
├── supabase/migrations/
├── Faulty_solar_panel/      # Local training dataset
├── package.json
└── README.md
```

## Prerequisites

- Node.js and npm
- Python 3.11 or 3.12
- A Supabase project
- A local or hosted FastAPI inference service
- A browser with camera and location permission support
- Optional: DroidCam and a phone on the same network

Use Python 3.11 or 3.12. PyTorch installation support may be unreliable on Python 3.14.

## Frontend Setup

From the project root:

```powershell
npm install
```

Create a root `.env` file:

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
VITE_MODEL_INFERENCE_URL=http://127.0.0.1:8000/predict

# Required only when using the optional WebSocket camera relay.
VITE_CAMERA_STREAM_URL=ws://127.0.0.1:8000
VITE_CAMERA_STREAM_TOKEN=YOUR_CAMERA_TOKEN
```

The frontend uses `VITE_*` variables. Do not use `NEXT_PUBLIC_*` variable names in this Vite application, and never place a Supabase service-role key in a browser environment.

Start the frontend:

```powershell
npm run dev
```

Open `http://localhost:5173`.

Useful frontend commands:

```powershell
npm run build
npm run typecheck
npm run lint
npm run preview
```

## Supabase Setup

Apply the migrations in `supabase/migrations/` to the same Supabase project, in filename order:

1. `20260824164000_create_solar_inspection_schema.sql`
2. `20260826123019_add_user_auth_to_inspection_schema.sql`

Using the Supabase SQL editor:

1. Open the project.
2. Paste and run the first migration.
3. Paste and run the second migration.

The schema creates:

- `inspections`
- `inspection_schedule`
- Ownership-scoped Row Level Security policies using `auth.uid()`

## ML Service Setup

From `ml_service/`:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
```

The training dataset should remain outside the source index and follow this structure:

```text
Faulty_solar_panel/
├── Bird-drop/
├── Clean/
├── Dusty/
├── Electrical-damage/
├── Snow-Covered/
└── Physical-Damage/
```

Train the model:

```powershell
python train.py --epochs 12
```

The training script saves the best checkpoint to:

```text
ml_service/models/solar_panel_mobilenetv3.pth
```

Start the API:

```powershell
$env:CAMERA_STREAM_TOKEN="YOUR_CAMERA_TOKEN"
uvicorn app:app --host 0.0.0.0 --port 8000
```

Verify it:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/health
```

The API exposes:

- `GET /health` - service status and loaded class names
- `POST /predict` - multipart image upload
- `WebSocket /camera/publish/{token}` - camera publisher endpoint
- `WebSocket /camera/view/{token}` - browser/capture endpoint

Only `Clean` is interpreted as normal. The API marks all fault-class names as faults.

Configure additional CORS origins as a comma-separated list:

```powershell
$env:CORS_ORIGINS="http://localhost:5173,http://127.0.0.1:5173"
```

## Camera Options

### Browser or DroidCam virtual camera

Open the Camera page and allow browser camera access. The browser requests a camera stream and, when a device label contains `DroidCam`, automatically switches to that device when possible.

### Optional phone WebSocket relay

Run the API with `CAMERA_STREAM_TOKEN` and set the matching frontend variables. Start the publisher from `ml_service/`:

```powershell
python camera_publisher.py `
  --camera-url "http://PHONE_IP:4747/video" `
  --relay-url "ws://SERVER_IP:8000/camera/publish/YOUR_CAMERA_TOKEN" `
  --fps 2
```

Set `VITE_CAMERA_STREAM_URL` to the relay base URL, for example `ws://127.0.0.1:8000`. The frontend will connect to `/camera/view/{VITE_CAMERA_STREAM_TOKEN}`.

## Inspection Flow

1. The user signs in.
2. A camera or uploaded image is selected.
3. The frontend creates or uses an inspection record.
4. Browser GPS context is requested and Open-Meteo weather is fetched.
5. The image is posted to `VITE_MODEL_INFERENCE_URL`.
6. The response is normalized and combined with weather context.
7. The cleaning decision is calculated.
8. Supabase stores the prediction, confidence, Grad-CAM details, weather, and status.
9. The dashboard and history update with the completed result.

If GPS or weather is unavailable, the inspection can continue and stores a weather error where available. If inference is unavailable or fails, the record is marked as `failed`.

## Model API Response

The included service returns:

```json
{
  "class": "Dusty",
  "confidence": 0.91,
  "is_fault": true,
  "all_classes": [
    {
      "class": "Dusty",
      "confidence": 0.91
    }
  ],
  "gradcam_image": "data:image/jpeg;base64,..."
}
```

Model predictions may be less reliable outside the lighting, angle, and panel types represented in the training dataset.

## Security Notes

- Do not commit `.env`, credentials, private keys, or model/phone tokens.
- Use only Supabase public/anonymous keys in the browser.
- Keep camera relay tokens private and use a unique value.
- Apply the authentication migration before using the app with shared or production data.
- Supabase RLS policies should remain enabled for both inspection tables.
