import * as assert from 'remix/assert'
import { describe, it } from 'remix/test'

import { confirmationProblem, hashPassword, passwordProblem, verifyPassword } from './passwords.ts'

describe('passwords (ADR 0029)', () => {
  it('accepts the right password and refuses any other', async () => {
    const hash = await hashPassword('une phrase assez longue')
    assert.match(hash, /^scrypt\$32768\$8\$3\$[\w-]+\$[\w-]+$/)
    assert.equal(await verifyPassword('une phrase assez longue', hash), true)
    assert.equal(await verifyPassword('une phrase assez longuE', hash), false)
    assert.equal(await verifyPassword('', hash), false)
  })

  it('salts every hash', async () => {
    assert.notEqual(
      await hashPassword('même mot de passe'),
      await hashPassword('même mot de passe'),
    )
  })

  it('answers false without a stored hash, or with a malformed one', async () => {
    assert.equal(await verifyPassword('une phrase assez longue', null), false)
    assert.equal(await verifyPassword('une phrase assez longue', 'md5$abc'), false)
  })

  it('compares the same text however its accents were typed (NFC)', async () => {
    const hash = await hashPassword('café au lait chaud')
    assert.equal(await verifyPassword('café au lait chaud', hash), true)
  })

  it('asks for 12 to 128 characters, nothing else', () => {
    assert.equal(
      passwordProblem('court'),
      'Trop court : 5 caractères sur 12 au minimum. Ajoutez-en 7.',
    )
    assert.match(passwordProblem('a') ?? '', /^Trop court : 1 caractère sur 12/)
    assert.equal(passwordProblem(''), 'Tapez un mot de passe.')
    assert.equal(passwordProblem('douze caract'), null)
    // Accents count once, typed as one character or as two.
    for (const e of ['é', 'e\u0301']) {
      assert.match(passwordProblem(e.repeat(11)) ?? '', /11 caractères sur 12.*Ajoutez-en 1\./)
    }
    assert.equal(passwordProblem('a'.repeat(128)), null)
    assert.equal(
      passwordProblem('a'.repeat(130)),
      'Trop long : 130 caractères sur 128 au maximum. Retirez-en 2.',
    )
  })

  it('says how a confirmation differs', () => {
    const password = 'Une phrase facile'
    assert.equal(confirmationProblem(password, password), null)
    assert.equal(confirmationProblem('le caf\u00e9 du coin', 'le cafe\u0301 du coin'), null)
    const cases: [string, RegExp][] = [
      ['', /une seconde fois/],
      ['une phrase facile', /majuscules/],
      ['Une phrase facile ', /espace en trop/],
      ['Une phrase difficile', /^Différent du premier/],
    ]
    for (const [typed, message] of cases) {
      assert.match(confirmationProblem(password, typed) ?? '', message, typed)
    }
  })
})
