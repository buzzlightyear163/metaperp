// Temporary: reads fee sharing of live coins and simulates a split. Sends nothing.
const web3 = require("@solana/web3.js"), pump = require("@pump-fun/pump-sdk"); const { chain } = require("./chain.cjs");
module.exports = async (req, res) => {
  const conn = new web3.Connection(process.env.RPC_URL || "https://solana-rpc.publicnode.com", "confirmed"), out = [], payer = new web3.PublicKey("UqN2p5bAzBqYdHXcgB6WLtuVrdvmy9JSAtgqZb3CMKw");
  const kp = web3.Keypair.generate(), c = chain(JSON.stringify([...kp.secretKey])); for (const [k, f] of Object.entries({ balance: () => c.balance(), oldSig: () => c.settle({ sig: require("bs58").default.encode(Buffer.alloc(64, 7)), lvbh: 0, wire: "" }, 1), rent: () => conn.getMinimumBalanceForRentExemption(0) })) try { out.push({ [k]: await f() }); } catch (e) { out.push(k + " " + String(e).slice(0, 160)); }
  const d = await (await fetch("https://lite-api.jup.ag/tokens/v2/toptrending/1h?limit=100")).json(), pk = d.map(t => t.id).filter(m => m.endsWith("pump")).map(m => new web3.PublicKey(m));
  for (const m of pk.slice(0, 6)) try { out.push({ poolHolds: await c.holds(pump.canonicalPumpPoolPda(m).toBase58(), m.toBase58()) }); } catch (e) { out.push("holds " + String(e).slice(0, 160)); }
  const infos = []; for (let i = 0; i < pk.length; i += 10) infos.push(...await conn.getMultipleAccountsInfo(pk.slice(i, i + 10).map(m => pump.feeSharingConfigPda(m)))); out.push({ pumps: pk.length, sharing: infos.filter(Boolean).length }); let n = 0;
  for (let i = 0; i < pk.length && n < 4; i++) if (infos[i]) { n++; const r = { mint: pk[i].toBase58() }; try {
    const cfg = pump.PUMP_SDK.decodeSharingConfig(infos[i]); r.shares = cfg.shareholders.map(s => s.shareBps); const sdk = new pump.OnlinePumpSdk(conn), f = await sdk.getMinimumDistributableFee(pk[i]); r.waiting = Number(f.distributableFees) / 1e9; r.can = f.canDistribute; r.graduated = f.isGraduated;
    const { instructions } = await sdk.buildDistributeCreatorFeesInstructions(pk[i], { payer }); r.ix = instructions.length; const bh = await conn.getLatestBlockhash(), tx = new web3.VersionedTransaction(new web3.TransactionMessage({ payerKey: payer, recentBlockhash: bh.blockhash, instructions: [web3.ComputeBudgetProgram.setComputeUnitLimit({ units: 400000 }), ...instructions] }).compileToV0Message()); r.bytes = tx.serialize().length; const s = (await conn.simulateTransaction(tx, { sigVerify: false, replaceRecentBlockhash: true })).value; r.err = s.err; r.cu = s.unitsConsumed; if (s.err) r.log = (s.logs || []).filter(l => /Error|failed/i.test(l)).slice(-2);
  } catch (e) { r.fail = String(e).slice(0, 200); } out.push(r); }
  res.json(out);
};
