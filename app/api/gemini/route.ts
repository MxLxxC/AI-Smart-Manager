import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { content } = await req.json();
    const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;

    if (!apiKey) return NextResponse.json({ error: "Missing API Key" }, { status: 500 });

    // 1. สแกนหาโมเดลทั้งหมดที่มีในกุญแจนี้
    const listRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
    const listData = await listRes.json();
    
    if (!listData.models) {
        console.error("❌ สแกนไม่พบโมเดล หรือ กุญแจมีปัญหา:", listData);
        return NextResponse.json({ error: "ไม่พบโมเดลที่ใช้งานได้" }, { status: 404 });
    }

    // 2. คัดกรองเอาเฉพาะโมเดลที่รองรับการพิมพ์ข้อความ (generateContent)
    const textModels = listData.models.filter((m: any) => 
        m.supportedGenerationMethods && m.supportedGenerationMethods.includes("generateContent")
    );

    if (textModels.length === 0) {
        return NextResponse.json({ error: "กุญแจนี้ไม่มีสิทธิ์ใช้โมเดลสร้างข้อความเลย" }, { status: 404 });
    }

    // 3. Auto-Pick: เลิกเดาชื่อ! จับโมเดลตัวที่ระบบอนุญาตมาใช้งานทันที
    // ระบบจะพยายามหาตัวที่มีคำว่า flash ก่อน ถ้าไม่มีให้เอาตัวแรกสุดในลิสต์เลย
    let selectedModel = textModels.find((m: any) => m.name.includes("flash")) || textModels[0];
    const targetModelName = selectedModel.name.replace("models/", "");

    console.log("=========================================");
    console.log(`🚀 [สำเร็จ!] ระบบ Auto-Pick ดึงโมเดลมาใช้คือ: ${targetModelName}`);
    console.log("=========================================");

    // 4. ยิงคำสั่งประมวลผลไปที่โมเดลที่หาเจอแบบเป๊ะๆ
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${targetModelName}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `สรุปข้อความนี้สั้นๆ ไม่เกิน 1 ประโยค: ${content}` }] }],
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("❌ AI Error Details:", data);
      return NextResponse.json({ error: data.error?.message || "AI Failed" }, { status: response.status });
    }

    return NextResponse.json({ summary: data.candidates[0].content.parts[0].text });

  } catch (error: any) {
    console.error("Server Error:", error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}