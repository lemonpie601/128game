# 밤의 생존자 128 (Night Survivor 128)

Cloudflare Workers Static Assets 기반으로 초고속 배포되는 뱀서라이크(Vampire Survivors-like) 웹 액션 서바이벌 게임입니다.

## 주요 기능
- **4명의 고유 캐릭터**: 알렌(성검 휩), 셀레나(마력 화살), 카인(단검 연사), 루나(수호 성서)
- **8종 무기 + 8종 초월 진화**: 무기 Lv.8 + 대응 패시브 보유 후 엘리트 보스 보물상자 오픈 시 진화
- **웨이브 디렉터 & 보스전**: 주기적 스웜 웨이브, 90초마다 엘리트 미니보스(상자 드롭), 10:00 최종 보스 [적월의 군주 노스페라투] 및 무한 모드
- **영구 강화 상점**: `localStorage` 기반 골드 및 6종 메타 업그레이드(부활 포함)
- **멀티 입력 지원**: 키보드(WASD/방향키), 마우스 드래그, 모바일 터치 가상 조이스틱
- **Web Audio 프로시저럴 사운드**: 외부 음원 파일 없이 경쾌한 타격음·보석 연쇄음·팡파레 제공

## 로컬 실행
```bash
npm run dev:local
# http://127.0.0.1:8787
```

## GitHub 업로드 & Cloudflare Workers 배포
1. GitHub(`https://github.com/lemonpie601/128game`)에 푸시:
   ```bash
   git push -u origin main
   ```
2. **Cloudflare Dashboard** → **Workers & Pages** → **Create** → **Import a repository**에서 `lemonpie601/128game` 선택
3. 빌드 설정:
   - **Build command**: *(비워두거나 `npm run build`)*
   - **Deploy command**: `npx wrangler deploy`
4. 배포 완료 후 `https://128game.<your-subdomain>.workers.dev` 에서 바로 플레이!
