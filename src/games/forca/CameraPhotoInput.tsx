// Captura de foto apenas pela câmera (sem galeria): usa câmera ao vivo quando disponível e fallback `capture` em HTTP local.
import { useEffect, useRef, useState } from 'react'
import { RiCameraLine, RiCameraSwitchLine, RiCloseLine, RiRefreshLine } from '@remixicon/react'
import { PaperButton } from '@/platform/ui'

const PHOTO_SIZE = 160
const PHOTO_QUALITY = 0.68

function cropSquareToJpeg(source: CanvasImageSource, width: number, height: number, mirror = false): string {
  const side = Math.min(width, height)
  const sx = (width - side) / 2
  const sy = (height - side) / 2
  const canvas = document.createElement('canvas')
  canvas.width = PHOTO_SIZE
  canvas.height = PHOTO_SIZE
  const ctx = canvas.getContext('2d')!
  if (mirror) {
    ctx.translate(PHOTO_SIZE, 0)
    ctx.scale(-1, 1)
  }
  ctx.drawImage(source, sx, sy, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE)
  return canvas.toDataURL('image/jpeg', PHOTO_QUALITY)
}

async function fileToJpeg(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = reject
      el.src = url
    })
    return cropSquareToJpeg(img, img.naturalWidth, img.naturalHeight, false)
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function CameraPhotoInput({ photo, onChange }: { photo: string | null; onChange: (dataUrl: string | null) => void }) {
  const [live, setLive] = useState(false)
  const [facing, setFacing] = useState<'user' | 'environment'>('user')
  const [error, setError] = useState<string | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const captureInputRef = useRef<HTMLInputElement>(null)

  const canLiveCamera = typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia)

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
  }

  useEffect(() => {
    if (!live) {
      stopStream()
      return
    }
    let cancelled = false
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: facing }, audio: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = stream
        if (videoRef.current) videoRef.current.srcObject = stream
      })
      .catch(() => {
        if (cancelled) return
        setLive(false)
        setError('Não foi possível abrir a câmera ao vivo. Use o botão abaixo para fotografar.')
      })
    return () => {
      cancelled = true
      stopStream()
    }
  }, [live, facing])

  const takeLivePhoto = () => {
    const v = videoRef.current
    if (!v || !v.videoWidth || !v.videoHeight) return
    const dataUrl = cropSquareToJpeg(v, v.videoWidth, v.videoHeight, facing === 'user')
    setLive(false)
    onChange(dataUrl)
  }

  const onCaptureFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const dataUrl = await fileToJpeg(file)
      setError(null)
      onChange(dataUrl)
    } catch {
      setError('Não deu para ler a foto. Tente tirar novamente.')
    }
  }

  const openCamera = () => {
    setError(null)
    if (canLiveCamera && !error) setLive(true)
    else captureInputRef.current?.click()
  }

  return (
    <div className="flex flex-col items-center gap-3">
      {/* capture="user" abre direto a câmera em celulares sem passar pela galeria */}
      <input
        ref={captureInputRef}
        type="file"
        accept="image/*"
        capture="user"
        className="hidden"
        aria-label="Tirar foto com a câmera"
        onChange={onCaptureFile}
      />

      {photo && !live && (
        <div className="flex flex-col items-center gap-2">
          <img
            src={photo}
            alt="Foto do jogador"
            className="size-32 rounded-full border-[3px] border-ink-dark object-cover shadow-[var(--shadow-paper)]"
          />
          <PaperButton
            icon={RiRefreshLine}
            onClick={() => {
              onChange(null)
              openCamera()
            }}
          >
            Tirar outra foto
          </PaperButton>
        </div>
      )}

      {live && (
        <div className="flex w-full flex-col items-center gap-3">
          <div className="relative size-48 overflow-hidden rounded-full border-[3px] border-ink-dark bg-black shadow-[var(--shadow-paper)]">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`size-full object-cover ${facing === 'user' ? '-scale-x-100' : ''}`}
            />
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <PaperButton icon={RiCameraLine} tone="primary" onClick={takeLivePhoto}>
              Capturar
            </PaperButton>
            <PaperButton
              icon={RiCameraSwitchLine}
              aria-label="Trocar câmera"
              onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))}
            >
              Virar
            </PaperButton>
            <PaperButton icon={RiCloseLine} onClick={() => setLive(false)}>
              Cancelar
            </PaperButton>
          </div>
        </div>
      )}

      {!photo && !live && (
        <button
          type="button"
          onClick={openCamera}
          className="sticker !flex-col !gap-2 !py-5 w-full"
        >
          <RiCameraLine aria-hidden className="size-10 text-ink" />
          <span className="text-xl">Tirar foto com a câmera</span>
        </button>
      )}

      {error && (
        <p role="status" className="text-center text-base text-ink-red">
          {error}
        </p>
      )}
    </div>
  )
}
