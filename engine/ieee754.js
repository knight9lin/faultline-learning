// Real IEEE-754 double-precision (64-bit) inspector using native Float64Array / BigUint64Array
const buf = new ArrayBuffer(8);
const f64 = new Float64Array(buf);
const u64 = new BigUint64Array(buf);

export function floatToBits(num) {
  f64[0] = num;
  const bits = u64[0].toString(2).padStart(64, '0');
  const sign = Number(bits[0]);
  const expBits = bits.slice(1, 12);
  const mantBits = bits.slice(12);
  const rawExp = parseInt(expBits, 2);
  const isSpecial = rawExp === 2047;
  const isSubnormal = rawExp === 0;
  const exponent = isSubnormal ? -1022 : rawExp - 1023;
  return {
    value: f64[0],
    exactString: formatExactFloat(f64[0]),
    bits,
    sign,
    expBits,
    mantBits,
    rawExp,
    exponent,
    isSubnormal,
    isSpecial,
    ulp: computeUlp(f64[0]),
  };
}

export function bitsToFloat(bits) {
  if (!/^[01]{64}$/.test(bits)) throw new Error('Expected 64-bit binary string');
  u64[0] = BigInt('0b' + bits);
  return f64[0];
}

export function toggleBit(bits, index) {
  const arr = bits.split('');
  arr[index] = arr[index] === '1' ? '0' : '1';
  return floatToBits(bitsToFloat(arr.join('')));
}

export function stepUlp(num, delta) {
  if (!Number.isFinite(num)) return floatToBits(num);
  f64[0] = num;
  const nextBits = u64[0] + BigInt(delta);
  u64[0] = nextBits;
  return floatToBits(f64[0]);
}

export function computeUlp(num) {
  if (!Number.isFinite(num)) return NaN;
  f64[0] = Math.abs(num);
  const current = u64[0];
  u64[0] = current + 1n;
  const next = f64[0];
  return next - Math.abs(num);
}

export function formatExactFloat(num) {
  if (Number.isNaN(num)) return 'NaN';
  if (!Number.isFinite(num)) return num > 0 ? '+Infinity' : '-Infinity';
  if (Object.is(num, -0)) return '-0';
  if (num === 0) return '0';
  const prec = num.toPrecision(17);
  // Strip trailing zeros after decimal if not exponential
  if (!prec.includes('e') && prec.includes('.')) {
    return prec.replace(/0+$/, '').replace(/\.$/, '');
  }
  return prec;
}

export function explainSum(a, b) {
  const aInfo = floatToBits(a);
  const bInfo = floatToBits(b);
  const sum = a + b;
  const sumInfo = floatToBits(sum);
  const targetInfo = floatToBits(Number((a + b).toFixed(12)));
  const ulpDiff = Number(BigInt('0b' + sumInfo.bits) - BigInt('0b' + targetInfo.bits));
  return { aInfo, bInfo, sumInfo, targetInfo, ulpDiff };
}
