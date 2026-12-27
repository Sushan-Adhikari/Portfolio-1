// Gets pictures and the CV ready for the server.
const base64 = async (blob) => { const bytes = new Uint8Array(await blob.arrayBuffer()); let out = ''; for (let i = 0; i < bytes.length; i += 32768) out += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(out) }
export const slug = (title) => (title ?? '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40).replace(/-$/, '') || 'project'

/** Makes a picture 640 pixels wide. The name is new every time, so that no browser shows the old one. */
export async function picture(file, title) {
  if (!file) throw new Error('No picture was chosen.')
  const source = await createImageBitmap(file).catch(() => { throw new Error('This file is not a picture that browsers can read.') })
  const width = 640, height = Math.round((source.height / source.width) * width)
  if (height > 1600) throw new Error('This picture is too tall.')
  const canvas = Object.assign(document.createElement('canvas'), { width, height }), pen = canvas.getContext('2d')
  pen.fillStyle = '#fff'; pen.fillRect(0, 0, width, height); pen.imageSmoothingQuality = 'high'; pen.drawImage(source, 0, 0, width, height)
  const save = (type) => new Promise((done) => canvas.toBlob(done, type, 0.85))
  let blob = await save('image/webp')
  if (blob?.type !== 'image/webp') blob = await save('image/jpeg') // Safari cannot write WebP
  return { path: `public/img/projects/${slug(title)}-${Date.now().toString(36)}-640.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`, data: await base64(blob), width, height }
}

export async function cvFile(file) {
  if (!file) throw new Error('No file was chosen.')
  if (file.size > 5_000_000) throw new Error('The CV is larger than 5 MB.')
  if (!(await file.slice(0, 5).text()).startsWith('%PDF-')) throw new Error('This file is not a PDF.')
  return base64(file)
}
