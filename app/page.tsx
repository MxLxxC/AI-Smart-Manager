'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'

export default function Home() {
  const [content, setContent] = useState('')
  const [loading, setLoading] = useState(false)
  const [notes, setNotes] = useState<any[]>([])

  // 1. ฟังก์ชันดึงข้อมูลจาก Supabase มาแสดงผล
  const fetchNotes = async () => {
    const { data, error } = await supabase
      .from('notes')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error) setNotes(data || []);
  };

  // 2. โหลดข้อมูลทันทีเมื่อเปิดหน้าเว็บ
  useEffect(() => {
    fetchNotes();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    setLoading(true);

    try {
      // 3. เรียกใช้งาน Gemini AI ผ่าน API Route
      const aiRes = await fetch('/api/gemini', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      });

      const aiData = await aiRes.json();
      
      if (!aiRes.ok) throw new Error(aiData.error || "AI Error");
      
      const aiResponse = aiData.summary;

      // 4. บันทึกข้อมูลต้นฉบับและข้อความสรุปจาก AI ลง Supabase
      const { error: supabaseError } = await supabase
        .from('notes')
        .insert([{ 
          content: content, 
          ai_summary: aiResponse,
          category: "AI Processed"
        }]);

      if (supabaseError) throw supabaseError;
      
      // 5. ล้างฟอร์มและดึงข้อมูลใหม่มาแสดงทันที
      setContent('');
      await fetchNotes(); 
      alert('บันทึกและสรุปด้วย AI สำเร็จแล้ว!');
      
    } catch (err) {
      console.error("Submit Error:", err);
      alert('เกิดข้อผิดพลาด: โปรดตรวจสอบการสร้างไฟล์ app/api/gemini/route.ts หรือ API Key');
    } finally {
      setLoading(false);
    }
  };

  // 🆕 ฟังก์ชันใหม่สำหรับลบข้อมูล
  const handleDelete = async (id: number) => {
    // แสดงหน้าต่างยืนยันก่อนลบ
    const isConfirmed = window.confirm("คุณแน่ใจหรือไม่ว่าต้องการลบข้อมูลนี้?");
    if (!isConfirmed) return;

    try {
      // สั่งลบข้อมูลจากตาราง notes โดยอ้างอิงจาก id
      const { error } = await supabase
        .from('notes')
        .delete()
        .eq('id', id);

      if (error) throw error;

      // อัปเดตหน้าจอให้การ์ดหายไปทันทีโดยไม่ต้องโหลดหน้าเว็บใหม่
      setNotes((prevNotes) => prevNotes.filter((note) => note.id !== id));
      
    } catch (error: any) {
      console.error("Delete Error:", error.message);
      alert("เกิดข้อผิดพลาดในการลบข้อมูล");
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center p-8 bg-gray-50 text-black font-sans">
      <div className="w-full max-w-4xl">
        <header className="text-center mb-12">
          <h1 className="text-4xl font-extrabold mb-2 text-blue-600 tracking-tight">AI Smart Manager</h1>
          <p className="text-gray-500">จดบันทึกของคุณ แล้วให้ Gemini AI ช่วยสรุปใจความสำคัญ</p>
        </header>
        
        {/* ส่วนฟอร์มบันทึกข้อมูล */}
        <section className="flex justify-center mb-16">
          <form onSubmit={handleSubmit} className="w-full max-w-2xl bg-white p-8 rounded-2xl shadow-lg border border-gray-100">
            <label className="block text-gray-700 mb-3 font-semibold text-lg">บันทึกข้อความใหม่</label>
            <textarea
              className="w-full p-4 border border-gray-200 rounded-xl mb-4 text-black focus:ring-2 focus:ring-blue-400 focus:border-transparent outline-none transition-all resize-none shadow-sm"
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="พิมพ์เหตุการณ์สำคัญ หรือเรื่องที่ต้องการจำไว้ที่นี่..."
              required
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 text-white py-4 rounded-xl hover:bg-blue-700 transition-all font-bold disabled:bg-gray-300 shadow-md flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <span className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></span>
                  AI กำลังประมวลผล...
                </>
              ) : (
                '🚀 บันทึกพร้อมสรุปด้วย AI'
              )}
            </button>
          </form>
        </section>

        {/* ส่วนแสดงรายการโน้ต */}
        <section>
          <h2 className="text-2xl font-bold mb-6 text-gray-800 flex items-center gap-2">
            📂 ประวัติการบันทึก
          </h2>
          <div className="grid gap-6 md:grid-cols-2">
            {notes.length === 0 && !loading && (
              <div className="col-span-full py-20 text-center bg-white rounded-2xl border-2 border-dashed border-gray-200">
                <p className="text-gray-400 text-lg">ยังไม่มีข้อมูลในระบบ ลองเริ่มบันทึกดูสิ!</p>
              </div>
            )}
            
            {notes.map((note) => (
              <div key={note.id} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 hover:shadow-md transition-all group overflow-hidden relative">
                <div className="absolute top-0 left-0 w-1 h-full bg-blue-500"></div>
                
                {/* 🆕 ปรับโครงสร้างส่วนหัวของการ์ดเพื่อใส่ปุ่มลบ */}
                <div className="flex justify-between items-start mb-4">
                  <span className="text-[10px] bg-blue-50 text-blue-600 px-3 py-1 rounded-full font-bold uppercase tracking-wider">
                    {note.category || 'Note'}
                  </span>
                  
                  {/* กลุ่มวันที่และปุ่มลบ */}
                  <div className="flex items-center gap-3">
                    <p className="text-[11px] text-gray-400 font-medium">
                      {new Date(note.created_at).toLocaleString('th-TH')}
                    </p>
                    <button
                      onClick={() => handleDelete(note.id)}
                      className="text-gray-300 hover:text-red-500 transition-colors p-1 rounded-md hover:bg-red-50"
                      title="ลบข้อมูล"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                        <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                      </svg>
                    </button>
                  </div>
                </div>
                
                <div className="mb-5">
                  <h3 className="text-[11px] font-bold text-gray-300 uppercase mb-2 tracking-widest">Original Message</h3>
                  <p className="text-gray-700 text-sm leading-relaxed line-clamp-3">{note.content}</p>
                </div>
                
                <div className="bg-gradient-to-br from-blue-50 to-indigo-50 p-4 rounded-xl border border-blue-100/50">
                  <h3 className="font-bold text-blue-700 text-xs mb-2 flex items-center gap-1">
                    ✨ สรุปโดย AI
                  </h3>
                  <p className="text-blue-900 text-sm italic font-medium">"{note.ai_summary}"</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  )
}