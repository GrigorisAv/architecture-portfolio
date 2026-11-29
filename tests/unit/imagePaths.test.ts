import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resolveLocalPath, storageResolver, uploadPlan, variantWidths } from '../../src/content/imagePaths.ts'

test('variants never upscale and always include the largest', () => {
  assert.deepEqual(variantWidths(3000), [800, 1600, 2400])
  assert.deepEqual(variantWidths(2400), [800, 1600, 2400])
  assert.deepEqual(variantWidths(1200), [800, 1200])
  assert.deepEqual(variantWidths(600), [600])
})
test('bundled and absolute paths resolve without a server', () => {
  assert.deepEqual(resolveLocalPath('local:pool-villa'), { src: 'pool-villa' })
  assert.deepEqual(resolveLocalPath('blob:http://x/1'), { src: 'blob:http://x/1' })
  assert.equal(resolveLocalPath('projects/abc/def'), null)
})
test('storage paths expand to a WebP srcset on the public bucket', () => {
  const r = storageResolver('https://x.supabase.co/storage/v1/object/public/media')('projects/p1/img', 1200)
  assert.equal(r.src, 'https://x.supabase.co/storage/v1/object/public/media/projects/p1/img-1200.webp')
  assert.deepEqual(r.srcset?.map((v) => v.width), [800, 1200])
})
test('uploads always produce every width, enlarging small photos and keeping the ratio', () => {
  const small = uploadPlan(800, 533)
  assert.deepEqual(small.variants.map((v) => v.width), [800, 1600, 2400])
  assert.deepEqual(small.variants.map((v) => v.height), [533, 1066, 1599])
  assert.equal(small.width, 2400)
  assert.equal(small.upscaled, true)
  const big = uploadPlan(6000, 4000)
  assert.deepEqual(big.variants, [{ width: 800, height: 533 }, { width: 1600, height: 1067 }, { width: 2400, height: 1600 }])
  assert.equal(big.upscaled, false)
  // Whatever a slot stores (or not), the resolver asks only for files the plan created.
  const asked = storageResolver('https://x/media')('home/a', null).srcset!.map((v) => v.width)
  assert.deepEqual(asked, small.variants.map((v) => v.width))
})
