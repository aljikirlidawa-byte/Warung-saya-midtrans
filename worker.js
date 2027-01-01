export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

    const url = new URL(request.url);
    const serverKey = String(env.MIDTRANS_SERVER_KEY || "").trim();
    const isProdRaw = String(env.MIDTRANS_IS_PRODUCTION || "").trim();
    const isProd = isProdRaw.toLowerCase() === "true";

    if (url.pathname === "/health") {
      return Response.json({
        ok: true,
        service: "warungsaya-midtrans",
        hasKey: Boolean(serverKey),
        keyPrefix: serverKey ? serverKey.slice(0, 14) : "",
        isProdRaw,
        isProd
      }, { headers: cors });
    }

    if (url.pathname === "/create-snap" && request.method === "POST") {
      if (!serverKey) {
        return Response.json({ error: "MIDTRANS_SERVER_KEY kosong" }, { status: 500, headers: cors });
      }
      const body = await request.json();
      const snapUrl = isProd
        ? "https://app.midtrans.com/snap/v1/transactions"
        : "https://app.sandbox.midtrans.com/snap/v1/transactions";
      const auth = btoa(serverKey + ":");
      const payload = body.transaction_details ? body : {
        transaction_details: {
          order_id: body.order_id,
          gross_amount: Math.round(Number(body.gross_amount || 0))
        },
        customer_details: {
          first_name: body.customer_name || "Pembeli Warung Saya",
          phone: body.customer_phone || ""
        }
      };
      const res = await fetch(snapUrl, {
        method: "POST",
        headers: {
          "Authorization": "Basic " + auth,
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      return Response.json(data, { status: res.status, headers: cors });
    }

    if (url.pathname === "/webhook" && request.method === "POST") {
      const payload = await request.json();
      const st = payload.transaction_status;
      const ok = st === "settlement" || (st === "capture" && payload.fraud_status === "accept");
      if (ok && payload.order_id) {
        const fbBase = (env.FIREBASE_DB_URL || "https://warung-saya-a9168-default-rtdb.asia-southeast1.firebasedatabase.app").replace(/\/$/, "");
        const ordersRes = await fetch(fbBase + "/warungsaya/orders.json");
        const orders = await ordersRes.json();
        if (Array.isArray(orders)) {
          const idx = orders.findIndex((o) => o && o.id === payload.order_id);
          if (idx !== -1) {
            await fetch(fbBase + "/warungsaya/orders/" + idx + ".json", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                status: "lunas",
                bank: "Lunas • Midtrans (" + (payload.payment_type || "Otomatis") + ")"
              })
            });
          }
        }
      }
      return Response.json({ ok: true }, { headers: cors });
    }

    return new Response("Not Found", { status: 404, headers: cors });
  }
};
Setelah commit ke worker.js dan workers.js, tunggu ~30 detik lalu kabari di sini supaya langsung saya tes /health dan /create-snap-nya.

export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    const url = new URL(request.url);
    if (url.pathname === "/health") {
      return Response.json({ ok: true, service: "warungsaya-midtrans" }, { headers: cors });
    }
    if (url.pathname === "/create-snap" && request.method === "POST") {
      const body = await request.json();
      const isProd = String(env.MIDTRANS_IS_PRODUCTION || "").toLowerCase() === "true";
      const snapUrl = isProd
        ? "https://app.midtrans.com/snap/v1/transactions"
        : "https://app.sandbox.midtrans.com/snap/v1/transactions";
      const auth = btoa(env.MIDTRANS_SERVER_KEY + ":");
      const res = await fetch(snapUrl, {
        method: "POST",
        headers: {
          "Authorization": "Basic " + auth,
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify({
          transaction_details: {
            order_id: body.order_id,
            gross_amount: Math.round(Number(body.gross_amount || 0))
          },
          customer_details: {
            first_name: body.customer_name || "Pembeli Warung Saya",
            phone: body.customer_phone || ""
          }
        })
      });
      const data = await res.json();
      return Response.json(data, { status: res.status, headers: cors });
    }
    if (url.pathname === "/webhook" && request.method === "POST") {
      const payload = await request.json();
      const st = payload.transaction_status;
      const ok = st === "settlement" || (st === "capture" && payload.fraud_status === "accept");
      if (ok && payload.order_id) {
        const fbBase = (env.FIREBASE_DB_URL || "https://warung-saya-a9168-default-rtdb.asia-southeast1.firebasedatabase.app").replace(/\/$/, "");
        const ordersRes = await fetch(fbBase + "/warungsaya/orders.json");
        const orders = await ordersRes.json();
        if (Array.isArray(orders)) {
          const idx = orders.findIndex((o) => o && o.id === payload.order_id);
          if (idx !== -1) {
            await fetch(fbBase + "/warungsaya/orders/" + idx + ".json", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                status: "lunas",
                bank: "Lunas • Midtrans (" + (payload.payment_type || "Otomatis") + ")"
              })
            });
          }
        }
      }
      return Response.json({ ok: true }, { headers: cors });
    }
    return new Response("Not Found", { status: 404, headers: cors });
  }
};




Itu isi workers yg laam
