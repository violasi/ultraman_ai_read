export async function getCamera(): Promise<MediaStream> {
  const devices = await navigator.mediaDevices.enumerateDevices()
  const videoDevices = devices.filter(d => d.kind === 'videoinput')

  const attempts: MediaStreamConstraints[] = []
  for (const device of videoDevices) {
    if (device.deviceId) {
      attempts.push({ video: { deviceId: { exact: device.deviceId } } })
    }
  }
  attempts.push(
    { video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } },
    { video: { facingMode: 'user' } },
    { video: true },
  )

  let lastError: unknown
  for (const constraints of attempts) {
    try {
      return await navigator.mediaDevices.getUserMedia(constraints)
    } catch (err) {
      lastError = err
    }
  }

  const errName = lastError instanceof DOMException ? lastError.name : ''
  const errMsg = lastError instanceof Error ? lastError.message : String(lastError)

  if (errName === 'NotAllowedError') {
    throw new Error('摄像头权限被拒绝。请点击地址栏左侧的锁图标允许摄像头，再重试。')
  }
  if (errName === 'NotFoundError') {
    throw new Error('未检测到摄像头。请连接摄像头后重试。')
  }
  throw new Error(`摄像头打开失败 (${errName})：${errMsg}`)
}
