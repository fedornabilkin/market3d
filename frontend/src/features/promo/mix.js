import {
  AudioBufferSource, BlobSource, BufferTarget, EncodedPacketSink, EncodedVideoPacketSource,
  Input, MP4, Mp4OutputFormat, Output, canEncodeAudio,
} from 'mediabunny'
import { beatGrid, BEATS, FRAMES_PER_BEAT } from './beats'

// Keep the audio at native speed and move the video timestamps to each beat.
// The supplied master has no B-frames, so decode and presentation order match.
export async function makeClip(movie, file) {
  const rate = 48000
  const decoder = new OfflineAudioContext(2, 1, rate)
  const audio = await decoder.decodeAudioData(await file.arrayBuffer())
  const grid = beatGrid(audio.getChannelData(0), rate)
  const offset = Math.max(0, grid[0] - .005)
  const length = grid[BEATS] - grid[0]
  const sound = new AudioBuffer({ numberOfChannels: Math.min(audio.numberOfChannels,2), length: Math.floor(length*rate), sampleRate: rate })
  for (let i = 0; i < sound.numberOfChannels; i++) {
    const channel = sound.getChannelData(i)
    audio.copyFromChannel(channel, i, Math.floor(offset*rate))
    for (let j = 0; j < channel.length; j++) {
      channel[j] *= Math.min(1, j/(rate*.004), (channel.length-1-j)/(rate*.7))
    }
  }
  if (!await canEncodeAudio('aac')) {
    const { registerAacEncoder } = await import('@mediabunny/aac-encoder')
    registerAacEncoder()
  }
  const input = new Input({ source: new BlobSource(movie), formats: [MP4] })
  try {
    const track = await input.getPrimaryVideoTrack()
    const decoderConfig = await track.getDecoderConfig()
    const output = new Output({ target: new BufferTarget(), format: new Mp4OutputFormat({ fastStart:'in-memory' }) })
    const video = new EncodedVideoPacketSource('avc')
    const music = new AudioBufferSource({ codec:'aac', bitrate:192000 })
    output.addVideoTrack(video)
    output.addAudioTrack(music)
    await output.start()
    const stamp = frame => {
      const beat = frame / FRAMES_PER_BEAT
      const i = Math.floor(beat)
      if (i >= BEATS) return length
      return grid[i] - grid[0] + (grid[i+1] - grid[i]) * (beat-i)
    }
    let frame = 0
    for await (const packet of new EncodedPacketSink(track).packets()) {
      const timestamp = stamp(frame)
      const duration = stamp(frame+1) - timestamp
      await video.add(packet.clone({timestamp, duration}), frame ? undefined : { decoderConfig })
      frame++
    }
    if (frame !== BEATS * FRAMES_PER_BEAT) throw new Error('Видеофайл загружен не полностью.')
    video.close()
    await music.add(sound)
    music.close()
    await output.finalize()
    return new Blob([output.target.buffer], { type:'video/mp4' })
  } finally { input.dispose() }
}
