import React, { useState, useRef, useEffect } from 'react';
import {
  PenTool, Layers, FolderHeart, Sparkles, Camera,
  Copy, Check, Download, Trash2, Save, RotateCw,
  EyeOff, ChevronLeft, ChevronRight, Smartphone
} from 'lucide-react';

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;

async function callGeminiAPI(prompt) {
  if (!GEMINI_API_KEY) {
    throw new Error("Vercel 환경 변수에 VITE_GEMINI_API_KEY가 등록되지 않았습니다.");
  }
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${GEMINI_API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
    }
  );
  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error?.message || "Gemini API 호출 중 오류가 발생했습니다.");
  }
  const data = await response.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text || "";
}

const compressImage = (file, maxWidth = 1200, quality = 0.8) => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
    };
  });
};

export default function App() {
  const [activeTab, setActiveTab] = useState('write');
  const [blogType, setBlogType] = useState('ryustore9799');
  const [category, setCategory] = useState('단품 맛집/카페 리뷰');
  const [subject, setSubject] = useState('');
  const [rawInfo, setRawInfo] = useState('');
  const [mustKeywords, setMustKeywords] = useState('');
  const [mustPhrases, setMustPhrases] = useState('');

  const [photos, setPhotos] = useState([]);
  const [photoLimitMode, setPhotoLimitMode] = useState(15);
  const [editingPhotoId, setEditingPhotoId] = useState(null);

  const [generatedTitle, setGeneratedTitle] = useState('');
  const [generatedBody, setGeneratedBody] = useState('');
  const [generatedTags, setGeneratedTags] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedType, setCopiedType] = useState('');

  const [savedPosts, setSavedPosts] = useState(() => {
    try {
      const saved = localStorage.getItem('olive_helper_posts');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [selectedArchivePost, setSelectedArchivePost] = useState(null);
  const [selectedSeriesIds, setSelectedSeriesIds] = useState([]);

  const [cardSlides, setCardSlides] = useState([]);
  const [currentSlideIdx, setCurrentSlideIdx] = useState(0);

  useEffect(() => {
    try {
      localStorage.setItem('olive_helper_posts', JSON.stringify(savedPosts));
    } catch (e) {
      console.warn(e);
    }
  }, [savedPosts]);

  const handlePhotoUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const targetFiles = files.slice(0, 100 - photos.length);
    const processed = await Promise.all(
      targetFiles.map(async (file, idx) => ({
        id: `${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        url: await compressImage(file),
        category: '메인메뉴/디저트',
        caption: file.name.replace(/\.[^/.]+$/, ''),
        rotation: 0,
        blurAreas: [],
      }))
    );
    setPhotos((prev) => [...prev, ...processed]);
  };

  const handleGeneratePost = async () => {
    if (!subject.trim()) return alert('가게명, 여행지 또는 주제를 입력해 주세요!');
    setIsLoading(true);
    try {
      const selectedPhotos = photos.slice(0, photoLimitMode);
      const photoGuide = selectedPhotos
        .map((p, i) => `[PHOTO_${i + 1}]: (${p.category}) ${p.caption}`)
        .join('\n');

      const personaPrompt = `
너는 네이버 블로거 '올리브'의 전담 콘텐츠 디렉터야. 아래 규칙을 100% 지켜서 즉시 발행 가능한 블로그 포스팅을 작성해줘.
[대상 블로그]: ${blogType === 'ryustore9799' ? "ryustore9799 (올리브's Archive - 맛집/카페/일상/정보)" : "dudco221 (올리브의 뚜벅뚜벅 - 여행 전문)"}
[카테고리]: ${category}
[주제/대상]: ${subject}
[재료/메모]: ${rawInfo}
[제목 필수 워딩]: ${mustKeywords || '없음'}
[본문 필수 문구]: ${mustPhrases || '없음'}

[올리브 고유 문체 및 페르소나]:
- 30대 서울 토박이('서울쥐 30년차'), 가성비 중시('지독한 돈아껴 여성'), 기록 철저한 '레전드 P(정리는 J처럼)', '테토녀', 쑥·팥·밤·흑임자·꾸덕한 디저트를 사랑하는 '할미입맛(Halmee Verified ✅)'.
- 친근한 해요체(~답니다, ~했었어요, ~하시죠!, ~라고 할 수 있겠습니다..). 문장 끝에 위트 있는 괄호 속마음 삽입 (예: (광고X #내돈내산), (반박시 여러분들 말이 다 맞음), (positive)).
- 모든 문단은 모바일 가독성을 위해 2~3줄 이내로 짧게 끊고 빈 줄 배치.

[고정 레이아웃 규칙]:
${blogType === 'ryustore9799'
  ? `- 제목 형식: 📍 ${subject} | 지역+핵심키워드 추천 (부가키워드)
- 도입부:
안녕하세요 리브 리브 올리브예요!
(방문 계기 3줄)
※ 운영 시간 ※
PS - 모든 포스팅은 AI 도움 없이 직접 작성합니다!
© 2026. 올리브's Archive All Rights Reserved.
- 본문 전 필수 요약 박스:
📖 n줄 요약 📖
📍 ${subject}
① 위치 / 내부
② 대표메뉴 / 가격
③ 특징
- 마무리: 추천 멘트 + 그럼 안-뇽! + 도로명 주소`
  : `- 제목 형식: [지역+주제 총정리/코스] 핵심키워드 3~4개 총정리
- 도입부:
Welcome! '올리브의 뚜벅뚜벅' 에 오신 걸 온 맘 다해 환영합니다! - 주인장 올리브 -
PS - 모든 포스팅은 AI 도움 없이 직접 작성합니다!
© 2026. 올리브의 뚜벅뚜벅 All Rights Reserved.
- 본문: 🗺️ 오늘의 여행루트 및 Ep.1~N 또는 STEP별 FAQ 총정리
- 마무리:
제가 직접 느끼고 경험해 본 것들만 공유한 것이라 주관적인 생각이 깃들어 있을 수 있습니다! 여행 계획 시 많은 도움이 되었으면 좋겠습니다!
궁금하신 내용 있으시면 언제든 답글 달아주세요! 아는 선에서 답변 드리겠습니다! 좋아요(♥)는 사랑입니다! :)
To be Continued...`}

[업로드된 사진 목록]:
${photoGuide || '사진 없음'}
위 사진이 있다면 문단 맥락에 어울리는 위치에 [PHOTO_1], [PHOTO_2] 형태로 한 줄씩 끼워 넣어줘.

출력 형식:
===TITLE===
(제목 1줄)
===BODY===
(본문 전체)
===TAGS===
(해시태그 15개)
`;
      const resultText = await callGeminiAPI(personaPrompt);
      const titleMatch = resultText.match(/===TITLE===\s*([\s\S]*?)\s*===BODY===/);
      const bodyMatch = resultText.match(/===BODY===\s*([\s\S]*?)\s*===TAGS===/);
      const tagsMatch = resultText.match(/===TAGS===\s*([\s\S]*)/);

      setGeneratedTitle(titleMatch ? titleMatch[1].trim() : `📍 ${subject} | 올리브 솔직 후기`);
      setGeneratedBody(bodyMatch ? bodyMatch[1].trim() : resultText);
      setGeneratedTags(tagsMatch ? tagsMatch[1].trim() : `#${subject.replace(/\s+/g, '')} #내돈내산`);
    } catch (err) {
      alert(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveArchive = () => {
    if (!generatedTitle && !generatedBody) return alert('저장할 초안 내용이 없습니다.');
    const newPost = {
      id: Date.now().toString(),
      blogType,
      category,
      subject,
      title: generatedTitle,
      body: generatedBody,
      tags: generatedTags,
      photos: photos.slice(0, photoLimitMode),
      status: '작성중',
      blogUrl: '',
      updatedAt: new Date().toLocaleDateString('ko-KR'),
    };
    setSavedPosts((prev) => [newPost, ...prev]);
    alert('📁 저장된 초안 아카이브에 보관되었습니다!');
  };

  const handleGenerateCardNews = async () => {
    const sourceText = generatedBody || rawInfo || subject;
    if (!sourceText.trim()) return alert('먼저 블로그 초안을 작성하거나 주제를 입력해 주세요!');
    setIsLoading(true);
    try {
      const cardPrompt = `
아래 블로그 글을 바탕으로 인스타그램 4:5 비율 카드뉴스 10장 슬라이드 데이터를 순수 JSON 배열로 만들어줘 (마크다운 백틱 없이).
제목: ${generatedTitle || subject}
내용: ${sourceText}
[규칙]: 1번 표지에는 절대 OLIVE ARCHIVE 문구 넣지 말 것. 8번은 솔직 장단점(pros 3개, cons 3개).
[
  { "page": 1, "type": "cover", "title": "...", "subtitle": "..." },
  { "page": 2, "type": "info", "title": "...", "lines": ["...", "...", "..."] },
  { "page": 3, "type": "mood", "title": "...", "lines": ["...", "..."] },
  { "page": 4, "type": "menu", "title": "...", "badge": "Halmee Verified ✅", "lines": ["...", "..."] },
  { "page": 5, "type": "menu", "title": "...", "badge": "", "lines": ["...", "..."] },
  { "page": 6, "type": "menu", "title": "...", "badge": "", "lines": ["...", "..."] },
  { "page": 7, "type": "tip", "title": "...", "lines": ["...", "..."] },
  { "page": 8, "type": "proscons", "title": "솔직 장단점 (내돈내산 찐후기)", "pros": ["...", "...", "..."], "cons": ["...", "...", "..."] },
  { "page": 9, "type": "receipt", "title": "올리브's 꿀팁 & 추천 조합", "lines": ["...", "..."] },
  { "page": 10, "type": "outro", "title": "자세한 후기는 블로그에서!", "subtitle": "프로필 링크 클릭 @${blogType}" }
]`;
      const rawJson = await callGeminiAPI(cardPrompt);
      const parsed = JSON.parse(rawJson.replace(/```json|```/g, '').trim());
      setCardSlides(parsed.map((s, idx) => ({ ...s, photoUrl: photos[idx]?.url || photos[0]?.url || '' })));
      setCurrentSlideIdx(0);
      setActiveTab('cardnews');
    } catch (err) {
      alert('카드뉴스 변환 오류: ' + err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const downloadCurrentSlidePNG = () => {
    const slide = cardSlides[currentSlideIdx];
    if (!slide) return;
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = slide.type === 'outro' ? '#3D5A3C' : '#FAF8F3';
    ctx.fillRect(0, 0, 1080, 1350);
    ctx.strokeStyle = slide.type === 'outro' ? '#A3B899' : '#D8D2C5';
    ctx.lineWidth = 4;
    ctx.strokeRect(48, 48, 984, 1254);
    ctx.fillStyle = slide.type === 'outro' ? '#E6ECE2' : '#3D5A3C';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(String(slide.page).padStart(2, '0'), 90, 120);
    ctx.font = 'bold 60px sans-serif';
    ctx.fillText(slide.title || '', 90, 230, 900);
    ctx.font = '36px sans-serif';
    if (slide.type === 'proscons') {
      ctx.fillStyle = '#3D5A3C';
      ctx.fillText('🐿️👍 PROS | 좋았던 점', 90, 360);
      (slide.pros || []).forEach((item, i) => {
        ctx.fillStyle = '#1F241D';
        ctx.fillText(`• ${item}`, 110, 430 + i * 65, 860);
      });
      ctx.fillStyle = '#B85D43';
      ctx.fillText('🐿️👎 CONS | 아쉬운 점', 90, 720);
      (slide.cons || []).forEach((item, i) => {
        ctx.fillStyle = '#1F241D';
        ctx.fillText(`• ${item}`, 110, 790 + i * 65, 860);
      });
    } else {
      const lines = slide.lines || (slide.subtitle ? [slide.subtitle] : []);
      lines.forEach((line, i) => ctx.fillText(line, 90, 360 + i * 70, 900));
    }
    const link = document.createElement('a');
    link.download = `olive_card_${String(slide.page).padStart(2, '0')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const renderPreviewBody = () => {
    if (!generatedBody) return null;
    return generatedBody.split(/(\[PHOTO_\d+\])/g).map((part, idx) => {
      const match = part.match(/^\[PHOTO_(\d+)\]$/);
      if (match) {
        const photo = photos[parseInt(match[1], 10) - 1];
        if (!photo) return null;
        return (
          <div key={idx} className="my-4 rounded-xl overflow-hidden border border-[#E5E0D5] bg-white shadow-sm">
            <div className="relative overflow-hidden flex items-center justify-center bg-black/5">
              <img
                src={photo.url}
                alt={photo.caption}
                style={{ transform: `rotate(${photo.rotation}deg) scale(${photo.rotation !== 0 ? 1.12 : 1})` }}
                className="w-full max-h-80 object-cover"
              />
              {photo.blurAreas.map((b, bi) => (
                <div
                  key={bi}
                  style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.r * 2}%`, height: `${b.r * 2}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full backdrop-blur-md bg-white/40 border border-white/60"
                />
              ))}
            </div>
            <div className="px-3 py-1.5 text-xs text-[#6B7267] flex justify-between bg-[#FAF8F3]">
              <span>📸 {photo.category}</span>
              <span>{photo.caption}</span>
            </div>
          </div>
        );
      }
      return <p key={idx} className="whitespace-pre-line leading-relaxed text-[15px] text-[#2A2F28] mb-2">{part}</p>;
    });
  };

  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#1F241D] pb-24">
      <header className="sticky top-0 z-30 bg-[#FAF8F3]/95 backdrop-blur border-b border-[#E5E0D5] px-4 py-3">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#3D5A3C] text-white flex items-center justify-center font-bold text-lg">🫒</div>
            <div>
              <h1 className="font-extrabold text-lg text-[#263A25]">Olive's HELPER</h1>
              <p className="text-[11px] text-[#6B7267]">올리브 전용 블로그 & 카드뉴스 스튜디오</p>
            </div>
          </div>
          <div className="flex bg-[#EFECE3] p-1 rounded-xl text-xs font-semibold">
            <button
              onClick={() => { setBlogType('ryustore9799'); setCategory('단품 맛집/카페 리뷰'); }}
              className={`px-3 py-1.5 rounded-lg ${blogType === 'ryustore9799' ? 'bg-[#3D5A3C] text-white' : 'text-[#5C6458]'}`}
            >
              ☕ 올리브's Archive
            </button>
            <button
              onClick={() => { setBlogType('dudco221'); setCategory('N일차 여행 코스기'); }}
              className={`px-3 py-1.5 rounded-lg ${blogType === 'dudco221' ? 'bg-[#3D5A3C] text-white' : 'text-[#5C6458]'}`}
            >
              🧳 올리브의 뚜벅뚜벅
            </button>
          </div>
        </div>
      </header>

      <nav className="max-w-5xl mx-auto px-4 pt-4">
        <div className="grid grid-cols-4 gap-2 bg-[#EFECE3] p-1.5 rounded-2xl text-xs sm:text-sm font-bold">
          <button onClick={() => setActiveTab('write')} className={`py-2.5 rounded-xl flex items-center justify-center gap-1 ${activeTab === 'write' ? 'bg-white text-[#3D5A3C] shadow-sm' : 'text-[#6B7267]'}`}>
            <PenTool className="w-4 h-4" /> 새 글 작성
          </button>
          <button onClick={() => setActiveTab('cardnews')} className={`py-2.5 rounded-xl flex items-center justify-center gap-1 ${activeTab === 'cardnews' ? 'bg-white text-[#3D5A3C] shadow-sm' : 'text-[#6B7267]'}`}>
            <Smartphone className="w-4 h-4" /> 카드뉴스
          </button>
          <button onClick={() => setActiveTab('series')} className={`py-2.5 rounded-xl flex items-center justify-center gap-1 ${activeTab === 'series' ? 'bg-white text-[#3D5A3C] shadow-sm' : 'text-[#6B7267]'}`}>
            <Layers className="w-4 h-4" /> 5곳 추천
          </button>
          <button onClick={() => setActiveTab('archive')} className={`py-2.5 rounded-xl flex items-center justify-center gap-1 ${activeTab === 'archive' ? 'bg-white text-[#3D5A3C] shadow-sm' : 'text-[#6B7267]'}`}>
            <FolderHeart className="w-4 h-4" /> 저장함 ({savedPosts.length})
          </button>
        </div>
      </nav>

      <main className="max-w-5xl mx-auto px-4 pt-5">
        {activeTab === 'write' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 space-y-4">
              <div className="bg-white p-5 rounded-2xl border border-[#E5E0D5] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#EBF1E8] text-[#3D5A3C]">{blogType}</span>
                  <select value={category} onChange={(e) => setCategory(e.target.value)} className="text-xs font-semibold bg-[#FAF8F3] border border-[#DCD6C8] rounded-lg px-2.5 py-1.5">
                    {blogType === 'ryustore9799' ? (
                      <>
                        <option>단품 맛집/카페 리뷰</option>
                        <option>웨딩홀 하객 리뷰</option>
                        <option>월간 일상 기록</option>
                        <option>자격증/꿀팁 정보성</option>
                        <option>쇼핑커넥트/제휴</option>
                      </>
                    ) : (
                      <>
                        <option>N일차 여행 코스기</option>
                        <option>여행 FAQ 총정리</option>
                        <option>단일 스팟 A to Z.zip</option>
                      </>
                    )}
                  </select>
                </div>
                <input type="text" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="가게명 / 여행지 / 핵심 주제 입력 *" className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCD6C8] bg-[#FAF8F3] text-sm" />
                <textarea rows={4} value={rawInfo} onChange={(e) => setRawInfo(e.target.value)} placeholder="위치, 운영시간, 메뉴/가격, 솔직 감상 메모" className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCD6C8] bg-[#FAF8F3] text-sm" />
                <div className="grid grid-cols-2 gap-2">
                  <input type="text" value={mustKeywords} onChange={(e) => setMustKeywords(e.target.value)} placeholder="제목 필수 워딩" className="px-3 py-2 rounded-xl border border-[#DCD6C8] bg-[#FAF8F3] text-xs" />
                  <input type="text" value={mustPhrases} onChange={(e) => setMustPhrases(e.target.value)} placeholder="본문 필수 문구" className="px-3 py-2 rounded-xl border border-[#DCD6C8] bg-[#FAF8F3] text-xs" />
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-[#E5E0D5] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold flex items-center gap-1"><Camera className="w-4 h-4 text-[#3D5A3C]" /> 사진 ({photos.length}/100)</span>
                  <div className="flex gap-1.5">
                    <select value={photoLimitMode} onChange={(e) => setPhotoLimitMode(Number(e.target.value))} className="text-[11px] bg-[#FAF8F3] border rounded-lg px-2 py-1">
                      <option value={15}>베스트 15장</option>
                      <option value={25}>베스트 25장</option>
                      <option value={100}>전체 배치</option>
                    </select>
                    <label className="cursor-pointer px-3 py-1.5 rounded-xl bg-[#3D5A3C] text-white text-xs font-bold">
                      + 추가
                      <input type="file" multiple accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                    </label>
                  </div>
                </div>

                {photos.length > 0 && (
                  <>
                    <div className="flex gap-2">
                      <button onClick={() => setPhotos((p) => p.map((x) => ({ ...x, rotation: 0 })))} className="flex-1 py-1.5 rounded-lg bg-[#EFECE3] text-xs font-semibold flex items-center justify-center gap-1">
                        <RotateCw className="w-3.5 h-3.5" /> 수평 정렬
                      </button>
                      <button onClick={() => setPhotos((p) => p.map((x) => ({ ...x, blurAreas: x.blurAreas.length ? [] : [{ x: 50, y: 35, r: 16 }] })))} className="flex-1 py-1.5 rounded-lg bg-[#EFECE3] text-xs font-semibold flex items-center justify-center gap-1">
                        <EyeOff className="w-3.5 h-3.5" /> 얼굴 블러
                      </button>
                      <button onClick={() => setPhotos([])} className="px-2.5 py-1.5 rounded-lg bg-red-50 text-red-600 text-xs font-semibold">비우기</button>
                    </div>
                    <div className="grid grid-cols-4 gap-2 max-h-48 overflow-y-auto">
                      {photos.map((photo, index) => (
                        <div key={photo.id} className="relative rounded-xl overflow-hidden border bg-[#FAF8F3]">
                          <img src={photo.url} alt="" style={{ transform: `rotate(${photo.rotation}deg)` }} className="w-full h-16 object-cover" />
                          <span className="absolute top-1 left-1 bg-black/60 text-white text-[10px] px-1 rounded">#{index + 1}</span>
                          <button onClick={() => setEditingPhotoId(editingPhotoId === photo.id ? null : photo.id)} className="absolute bottom-1 right-1 bg-white/90 text-[10px] font-bold px-1.5 rounded">보정</button>
                        </div>
                      ))}
                    </div>
                    {editingPhotoId && (() => {
                      const target = photos.find((p) => p.id === editingPhotoId);
                      if (!target) return null;
                      return (
                        <div className="p-3 rounded-xl bg-[#FAF8F3] border border-[#3D5A3C] space-y-2">
                          <div className="flex justify-between text-xs font-bold">
                            <span>클릭 위치 블러 추가 / 각도 보정</span>
                            <button onClick={() => setEditingPhotoId(null)}>닫기 ✕</button>
                          </div>
                          <div
                            onClick={(e) => {
                              const rect = e.currentTarget.getBoundingClientRect();
                              const x = ((e.clientX - rect.left) / rect.width) * 100;
                              const y = ((e.clientY - rect.top) / rect.height) * 100;
                              setPhotos((prev) => prev.map((p) => p.id === target.id ? { ...p, blurAreas: [...p.blurAreas, { x, y, r: 14 }] } : p));
                            }}
                            className="relative w-full h-40 bg-black/10 rounded-lg overflow-hidden cursor-crosshair"
                          >
                            <img src={target.url} alt="" style={{ transform: `rotate(${target.rotation}deg) scale(${target.rotation !== 0 ? 1.15 : 1})` }} className="w-full h-full object-contain" />
                            {target.blurAreas.map((b, bi) => (
                              <div key={bi} style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.r * 2}%`, height: `${b.r * 2}%` }} className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full backdrop-blur-md bg-white/50" />
                            ))}
                          </div>
                          <div className="flex items-center gap-2 text-xs">
                            <span>{target.rotation}°</span>
                            <input type="range" min="-10" max="10" step="0.5" value={target.rotation} onChange={(e) => {
                              const val = parseFloat(e.target.value);
                              setPhotos((prev) => prev.map((p) => p.id === target.id ? { ...p, rotation: val } : p));
                            }} className="flex-1" />
                            <button onClick={() => setPhotos((prev) => prev.map((p) => p.id === target.id ? { ...p, blurAreas: [] } : p))} className="px-2 py-1 bg-white border rounded">초기화</button>
                          </div>
                        </div>
                      );
                    })()}
                  </>
                )}
              </div>

              <button onClick={handleGeneratePost} disabled={isLoading} className="w-full py-3.5 rounded-2xl bg-[#3D5A3C] text-white font-extrabold text-sm flex items-center justify-center gap-2">
                <Sparkles className="w-4 h-4" />
                {isLoading ? '올리브 감성으로 작성 중...' : '올리브 블로그 초안 생성하기'}
              </button>
            </div>

            <div className="lg:col-span-6">
              <div className="bg-white rounded-3xl border border-[#E5E0D5] overflow-hidden">
                <div className="bg-[#03C75A] text-white px-4 py-2.5 text-xs font-bold flex justify-between">
                  <span>NAVER Blog 모바일 미리보기</span>
                  <span>{blogType}</span>
                </div>
                {!generatedBody ? (
                  <div className="p-12 text-center text-[#8C9488] space-y-2">
                    <p className="text-3xl">🫒</p>
                    <p className="text-sm font-semibold">왼쪽에 주제와 메모를 입력하고 생성 버튼을 눌러주세요!</p>
                  </div>
                ) : (
                  <div className="p-5 space-y-4">
                    <input type="text" value={generatedTitle} onChange={(e) => setGeneratedTitle(e.target.value)} className="w-full font-extrabold text-lg border-b pb-2 focus:outline-none" />
                    <div className="max-h-[460px] overflow-y-auto pr-1">{renderPreviewBody()}</div>
                    <div className="pt-2 border-t text-xs text-[#3D5A3C]">{generatedTags}</div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(`${generatedTitle}\n\n${generatedBody}\n\n${generatedTags}`);
                          setCopiedType('all');
                          setTimeout(() => setCopiedType(''), 2000);
                        }}
                        className="py-2.5 rounded-xl bg-[#FAF8F3] border text-xs font-bold flex items-center justify-center gap-1"
                      >
                        {copiedType === 'all' ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                        {copiedType === 'all' ? '복사 완료!' : '전체 복사'}
                      </button>
                      <button onClick={handleSaveArchive} className="py-2.5 rounded-xl bg-[#EBF1E8] text-[#3D5A3C] text-xs font-bold flex items-center justify-center gap-1">
                        <Save className="w-4 h-4" /> 완료 포스팅 저장
                      </button>
                    </div>
                    <button onClick={handleGenerateCardNews} disabled={isLoading} className="w-full py-3 rounded-xl bg-[#1F241D] text-white text-xs font-extrabold flex items-center justify-center gap-1">
                      <Smartphone className="w-4 h-4" /> ⚡ 인스타 카드뉴스 10장 원클릭 생성
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'cardnews' && (
          <div className="bg-white p-6 rounded-3xl border border-[#E5E0D5] space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-[#263A25]">📱 인스타 카드뉴스 10장 (4:5)</h2>
              <button onClick={handleGenerateCardNews} disabled={isLoading} className="px-4 py-2 rounded-xl bg-[#3D5A3C] text-white text-xs font-bold">
                {isLoading ? '생성 중...' : '⚡ 현재 글로 새로 만들기'}
              </button>
            </div>
            {cardSlides.length === 0 ? (
              <p className="py-12 text-center text-xs text-[#8C9488]">초안 작성 후 카드뉴스 원클릭 생성을 눌러주세요!</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                <div className="md:col-span-6 flex flex-col items-center">
                  {(() => {
                    const slide = cardSlides[currentSlideIdx];
                    if (!slide) return null;
                    const isOutro = slide.type === 'outro';
                    return (
                      <div className={`w-full max-w-[340px] aspect-[4/5] rounded-2xl p-6 flex flex-col justify-between shadow-lg border ${isOutro ? 'bg-[#3D5A3C] text-white' : 'bg-[#FAF8F3] text-[#1F241D]'}`}>
                        <div className="flex justify-between text-xs font-bold opacity-75">
                          <span>{String(slide.page).padStart(2, '0')} / 10</span>
                          {slide.badge && <span className="px-2 py-0.5 rounded-full bg-[#3D5A3C] text-white text-[10px]">{slide.badge}</span>}
                        </div>
                        <div className="my-auto space-y-3">
                          <h3 className="font-card-title text-2xl">{slide.title}</h3>
                          {slide.photoUrl && slide.type !== 'proscons' && !isOutro && (
                            <img src={slide.photoUrl} alt="" className="w-full h-36 rounded-xl object-cover" />
                          )}
                          {slide.type === 'proscons' ? (
                            <div className="space-y-2 text-left">
                              <div className="p-2.5 rounded-xl bg-[#EBF1E8]">
                                <p className="font-bold text-xs text-[#3D5A3C]">🐿️👍 PROS | 좋았던 점</p>
                                {(slide.pros || []).map((p, i) => <p key={i} className="font-card-body text-base">• {p}</p>)}
                              </div>
                              <div className="p-2.5 rounded-xl bg-[#F6EAE6]">
                                <p className="font-bold text-xs text-[#B85D43]">🐿️👎 CONS | 아쉬운 점</p>
                                {(slide.cons || []).map((c, i) => <p key={i} className="font-card-body text-base">• {c}</p>)}
                              </div>
                            </div>
                          ) : (
                            (slide.lines || (slide.subtitle ? [slide.subtitle] : [])).map((line, i) => (
                              <p key={i} className="font-card-body text-lg">{line}</p>
                            ))
                          )}
                        </div>
                        <div className="text-[11px] opacity-60 text-right">@{blogType}</div>
                      </div>
                    );
                  })()}
                  <div className="flex items-center gap-3 mt-4">
                    <button onClick={() => setCurrentSlideIdx((i) => Math.max(0, i - 1))} disabled={currentSlideIdx === 0} className="p-2 rounded-full bg-[#EFECE3]"><ChevronLeft className="w-4 h-4" /></button>
                    <span className="text-xs font-bold">{currentSlideIdx + 1} / {cardSlides.length}</span>
                    <button onClick={() => setCurrentSlideIdx((i) => Math.min(cardSlides.length - 1, i + 1))} disabled={currentSlideIdx === cardSlides.length - 1} className="p-2 rounded-full bg-[#EFECE3]"><ChevronRight className="w-4 h-4" /></button>
                  </div>
                  <button onClick={downloadCurrentSlidePNG} className="mt-3 px-4 py-2 rounded-xl bg-[#3D5A3C] text-white text-xs font-bold flex items-center gap-1">
                    <Download className="w-4 h-4" /> PNG 저장
                  </button>
                </div>
                <div className="md:col-span-6 space-y-3 bg-[#FAF8F3] p-4 rounded-2xl">
                  <p className="text-xs font-bold text-[#3D5A3C]">✏️ {currentSlideIdx + 1}번 카드 문구 수정</p>
                  <input type="text" value={cardSlides[currentSlideIdx]?.title || ''} onChange={(e) => {
                    const val = e.target.value;
                    setCardSlides((prev) => prev.map((s, idx) => idx === currentSlideIdx ? { ...s, title: val } : s));
                  }} className="w-full px-3 py-2 rounded-xl border bg-white text-sm font-bold" />
                  {cardSlides[currentSlideIdx]?.lines && (
                    <textarea rows={4} value={(cardSlides[currentSlideIdx]?.lines || []).join('\n')} onChange={(e) => {
                      const arr = e.target.value.split('\n');
                      setCardSlides((prev) => prev.map((s, idx) => idx === currentSlideIdx ? { ...s, lines: arr } : s));
                    }} className="w-full px-3 py-2 rounded-xl border bg-white text-xs" />
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'series' && (
          <div className="bg-white p-6 rounded-3xl border border-[#E5E0D5] space-y-4">
            <h2 className="text-base font-extrabold text-[#263A25]">☕ 저장된 리뷰로 '5곳 추천 시리즈' 엮기</h2>
            {savedPosts.length === 0 ? (
              <p className="text-xs text-[#8C9488] py-8 text-center">저장된 리뷰가 없습니다.</p>
            ) : (
              <div className="space-y-2">
                {savedPosts.map((post) => (
                  <label key={post.id} className="flex items-center gap-3 p-3 rounded-xl border bg-[#FAF8F3] cursor-pointer">
                    <input type="checkbox" checked={selectedSeriesIds.includes(post.id)} onChange={(e) => {
                      setSelectedSeriesIds((prev) => e.target.checked ? [...prev, post.id] : prev.filter((id) => id !== post.id));
                    }} />
                    <div className="flex-1">
                      <p className="text-xs font-bold">{post.title}</p>
                      <p className="text-[11px] text-[#6B7267]">{post.updatedAt}</p>
                    </div>
                  </label>
                ))}
                <button
                  onClick={() => {
                    const chosen = savedPosts.filter((p) => selectedSeriesIds.includes(p.id));
                    if (chosen.length < 2) return alert('최소 2개 이상 선택해 주세요!');
                    setSubject(`${chosen.map((c) => c.subject).join(', ')} 추천 시리즈`);
                    setRawInfo(chosen.map((c, i) => `[${i + 1}] ${c.title}\n${c.body.slice(0, 300)}`).join('\n\n'));
                    setCategory('5곳 추천 시리즈');
                    setActiveTab('write');
                  }}
                  className="w-full py-3 rounded-xl bg-[#3D5A3C] text-white text-xs font-bold"
                >
                  선택한 {selectedSeriesIds.length}개 리뷰로 시리즈 쓰기
                </button>
              </div>
            )}
          </div>
        )}

        {activeTab === 'archive' && (
          <div className="space-y-4">
            {selectedArchivePost ? (
              <div className="bg-white p-6 rounded-3xl border border-[#E5E0D5] space-y-4">
                <div className="flex justify-between text-xs">
                  <button onClick={() => setSelectedArchivePost(null)} className="font-bold text-[#3D5A3C]">← 목록으로</button>
                  <span>수정일: {selectedArchivePost.updatedAt}</span>
                </div>
                <input type="text" value={selectedArchivePost.title} onChange={(e) => setSelectedArchivePost({ ...selectedArchivePost, title: e.target.value })} className="w-full px-3 py-2 rounded-xl border font-bold text-sm" />
                <div className="flex gap-2">
                  <select value={selectedArchivePost.status} onChange={(e) => setSelectedArchivePost({ ...selectedArchivePost, status: e.target.value })} className="px-3 py-2 rounded-xl border text-xs font-bold">
                    <option value="작성중">📝 작성중</option>
                    <option value="발행완료">✅ 발행완료</option>
                  </select>
                  <input type="text" placeholder="발행된 블로그 URL" value={selectedArchivePost.blogUrl || ''} onChange={(e) => setSelectedArchivePost({ ...selectedArchivePost, blogUrl: e.target.value })} className="flex-1 px-3 py-2 rounded-xl border text-xs" />
                </div>
                <textarea rows={12} value={selectedArchivePost.body} onChange={(e) => setSelectedArchivePost({ ...selectedArchivePost, body: e.target.value })} className="w-full px-3 py-2 rounded-xl border text-sm" />
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      const updated = { ...selectedArchivePost, updatedAt: new Date().toLocaleDateString('ko-KR') };
                      setSavedPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
                      alert('💾 업데이트되었습니다!');
                    }}
                    className="flex-1 py-3 rounded-xl bg-[#3D5A3C] text-white text-xs font-bold"
                  >
                    💾 변경사항 업데이트 저장
                  </button>
                  <button
                    onClick={() => {
                      setGeneratedTitle(selectedArchivePost.title);
                      setGeneratedBody(selectedArchivePost.body);
                      setGeneratedTags(selectedArchivePost.tags || '');
                      setPhotos(selectedArchivePost.photos || []);
                      setActiveTab('write');
                    }}
                    className="px-4 py-3 rounded-xl bg-[#EFECE3] text-xs font-bold"
                  >
                    에디터로 불러오기
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {savedPosts.length === 0 ? (
                  <div className="col-span-2 bg-white p-12 rounded-3xl border text-center text-xs text-[#8C9488]">저장된 포스팅이 없습니다.</div>
                ) : (
                  savedPosts.map((post) => (
                    <div key={post.id} onClick={() => setSelectedArchivePost(post)} className="bg-white p-4 rounded-2xl border hover:border-[#3D5A3C] cursor-pointer space-y-2">
                      <div className="flex justify-between">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${post.status === '발행완료' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>{post.status}</span>
                        <button onClick={(e) => { e.stopPropagation(); setSavedPosts((prev) => prev.filter((p) => p.id !== post.id)); }} className="text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                      <h3 className="font-bold text-sm line-clamp-1">{post.title}</h3>
                      <p className="text-xs text-[#6B7267] line-clamp-2">{post.body}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
