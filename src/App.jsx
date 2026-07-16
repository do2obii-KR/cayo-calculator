import React, { useState, useEffect } from 'react';

// 카요 페리코 데이터 정의 (1.73 패치 너프 기준 및 보정치 반영)
const TARGETS = {
  pink_diamond: { name: "핑크 다이아몬드", normal: 910000, hard: 1001000, multiplier: 1.00 },
  bonds: { name: "무기명 채권", normal: 616000, hard: 677600, multiplier: 1.05 },
  necklace: { name: "루비 목걸이", normal: 560000, hard: 616000, multiplier: 1.10 },
  tequila: { name: "신시미토 테킬라", normal: 400000, hard: 440000, multiplier: 1.20 }
};

const LOOT_ITEMS = {
  gold: { name: "금", value: 300000, weight: 66.7, requiresMulti: true },
  cocaine: { name: "코카인", value: 182250, weight: 50.0, requiresMulti: false },
  art: { name: "미술품", value: 162000, weight: 50.0, requiresMulti: false, discrete: true },
  weed: { name: "마리화나", value: 121500, weight: 37.5, requiresMulti: false },
  cash: { name: "현금", value: 74925, weight: 25.0, requiresMulti: false }
};

export default function App() {
  // 중복 선언된 playerCount 픽스 (기본값 1인으로 설정)
  const [playerCount, setPlayerCount] = useState(1);
  const [targetKey, setTargetKey] = useState('pink_diamond');
  const [isHard, setIsHard] = useState(false);
  const [isElite, setIsElite] = useState(false);

  // 1. 사전 조사(정찰)한 보조 목표물 총 수량
  const [scoutedLoot, setScoutedLoot] = useState({
    gold: 0,
    cocaine: 0,
    art: 0,
    weed: 0,
    cash: 0
  });

  // 플레이어별 보조 목표물 담은 수량
  const [playersLoot, setPlayersLoot] = useState([
    { gold: 0, cocaine: 0, art: 0, weed: 0, cash: 0 },
    { gold: 0, cocaine: 0, art: 0, weed: 0, cash: 0 },
    { gold: 0, cocaine: 0, art: 0, weed: 0, cash: 0 },
    { gold: 0, cocaine: 0, art: 0, weed: 0, cash: 0 }
  ]);

  // 분배율 (기본적으로 균등 분배율 계산)
  const [cuts, setCuts] = useState([100, 0, 0, 0]);

  // 플레이어 수 변경 시 상태 처리
  useEffect(() => {
    let defaultCuts = [100, 0, 0, 0];
    if (playerCount === 2) defaultCuts = [50, 50, 0, 0];
    if (playerCount === 3) defaultCuts = [40, 30, 30, 0];
    if (playerCount === 4) defaultCuts = [25, 25, 25, 25];
    setCuts(defaultCuts);

    // 1인 플레이 시 금 관련 리셋
    if (playerCount === 1) {
      setScoutedLoot(prev => ({ ...prev, gold: 0 }));
      setPlayersLoot(prev => prev.map(loot => ({ ...loot, gold: 0 })));
    } else {
      // 인원 범위 밖의 플레이어 가방 리셋
      setPlayersLoot(prev => prev.map((loot, idx) => {
        if (idx >= playerCount) {
          return { gold: 0, cocaine: 0, art: 0, weed: 0, cash: 0 };
        }
        return loot;
      }));
    }
  }, [playerCount]);

  // 특정 목표물이 현재 모든 플레이어 가방에 총 몇 개 담겨있는지 계산
  const getTotalPackedAmount = (itemKey) => {
    let total = 0;
    for (let i = 0; i < playerCount; i++) {
      total += playersLoot[i][itemKey] || 0;
    }
    return parseFloat(total.toFixed(3));
  };

  // 특정 플레이어의 현재 가방 무게(%) 계산
  const getBagWeight = (loot) => {
    let total = 0;
    Object.keys(loot).forEach(key => {
      total += loot[key] * LOOT_ITEMS[key].weight;
    });
    return Math.min(100, parseFloat(total.toFixed(1)));
  };

  // 정찰 목표물 수량 조절 핸들러
  const handleScoutedChange = (itemKey, amount) => {
    setScoutedLoot(prev => {
      const nextVal = Math.max(0, prev[itemKey] + amount);
      const currentPacked = getTotalPackedAmount(itemKey);
      if (currentPacked > nextVal) {
        adjustPackedLootToLimit(itemKey, nextVal);
      }
      return { ...prev, [itemKey]: nextVal };
    });
  };

  // 정찰 수량이 줄어들었을 때 플레이어들 가방에서 초과분을 빼는 헬퍼 함수
  const adjustPackedLootToLimit = (itemKey, limit) => {
    setPlayersLoot(prev => {
      let remainingLimit = limit;
      return prev.map((loot, idx) => {
        if (idx >= playerCount) return loot;
        const currentAmount = loot[itemKey] || 0;
        if (currentAmount <= remainingLimit) {
          remainingLimit -= currentAmount;
          return loot;
        } else {
          const newAmount = parseFloat(remainingLimit.toFixed(3));
          remainingLimit = 0;
          return { ...loot, [itemKey]: newAmount };
        }
      });
    });
  };

  // 획득 추가/제거 핸들러
  const handleLootChange = (playerIndex, itemKey, direction) => {
    const currentLoot = { ...playersLoot[playerIndex] };
    const item = LOOT_ITEMS[itemKey];
    const currentWeight = getBagWeight(currentLoot);
    const itemWeight = item.weight;

    const currentTotalPacked = getTotalPackedAmount(itemKey);
    const availableStock = scoutedLoot[itemKey] - currentTotalPacked;

    if (direction === 'add') {
      if (currentWeight >= 100 || availableStock <= 0) return;

      if (item.discrete) {
        if (100 - currentWeight >= itemWeight && availableStock >= 1) {
          currentLoot[itemKey] = (currentLoot[itemKey] || 0) + 1;
        }
      } else {
        const availableSpace = 100 - currentWeight;
        const maxAddBySpace = availableSpace / itemWeight;
        const actualAddAmount = Math.min(1.0, maxAddBySpace, availableStock);

        if (actualAddAmount > 0) {
          currentLoot[itemKey] = parseFloat(((currentLoot[itemKey] || 0) + actualAddAmount).toFixed(3));
        }
      }
    } else if (direction === 'remove') {
      const amount = currentLoot[itemKey] || 0;
      if (amount <= 0) return;

      if (item.discrete) {
        currentLoot[itemKey] = Math.max(0, amount - 1);
      } else {
        const fractionalPart = amount % 1;
        if (fractionalPart > 0) {
          currentLoot[itemKey] = parseFloat((amount - fractionalPart).toFixed(3));
        } else {
          currentLoot[itemKey] = Math.max(0, amount - 1);
        }
      }
    }

    const nextPlayersLoot = [...playersLoot];
    nextPlayersLoot[playerIndex] = currentLoot;
    setPlayersLoot(nextPlayersLoot);
  };

  // 5% 단위 분배율 조절
  const adjustCut = (index, amount) => {
    const nextCuts = [...cuts];
    const targetValue = nextCuts[index] + amount;
    if (targetValue >= 0 && targetValue <= 100) {
      nextCuts[index] = targetValue;
      setCuts(nextCuts);
    }
  };

  // 균등 분배
  const handleEqualDistribute = () => {
    let equalCuts = [0, 0, 0, 0];
    if (playerCount === 1) equalCuts = [100, 0, 0, 0];
    else if (playerCount === 2) equalCuts = [50, 50, 0, 0];
    else if (playerCount === 3) equalCuts = [40, 30, 30, 0];
    else if (playerCount === 4) equalCuts = [25, 25, 25, 25];
    setCuts(equalCuts);
  };

  // --- 핵심 계산 로직 수정부 ---
  const primaryValue = isHard ? TARGETS[targetKey].hard : TARGETS[targetKey].normal;
  const secondaryMultiplier = TARGETS[targetKey].multiplier; // 1. 타겟에 따른 보정 배율 가져오기

  // 2. 보조 목표물 원금(Base Value) 계산
  let secondaryBaseValue = 0;
  for (let i = 0; i < playerCount; i++) {
    const loot = playersLoot[i];
    Object.keys(loot).forEach(key => {
      secondaryBaseValue += (loot[key] || 0) * LOOT_ITEMS[key].value;
    });
  }

  // 3. 보정 배율이 적용된 최종 보조 목표물 가치
  const secondaryTotalValue = secondaryBaseValue * secondaryMultiplier;

  // 총수익 및 수수료 공제
  const totalGross = primaryValue + secondaryTotalValue;
  const fees = Math.round(totalGross * 0.12);
  const totalNet = totalGross - fees;

  const totalCutsPercentage = cuts.slice(0, playerCount).reduce((sum, val) => sum + val, 0);
  const cutsValid = totalCutsPercentage === 100;

  // 엘리트 보너스 금액
  const eliteBonusAmount = isElite ? (isHard ? 100000 : 50000) : 0;

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 p-4 md:p-8 font-sans">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* 헤더 */}
        <div className="bg-slate-800 border-l-4 border-yellow-500 p-6 rounded-lg shadow-lg">
          <h1 className="text-2xl md:text-3xl font-black text-yellow-500 tracking-wider">
            카요 페리코 습격 수익 계산기
          </h1>
          <p className="text-sm text-slate-400 mt-1">GTA 5 Online (v1.73 패치 - 보조 목표물 가치 보정치 완벽 반영)</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* 설정 및 정찰 영역 */}
          <div className="lg:col-span-2 space-y-6">

            {/* 1. 습격 환경 설정 */}
            <div className="bg-slate-800 p-5 rounded-lg shadow space-y-4">
              <h2 className="text-lg font-bold text-yellow-400">1. 습격 환경 설정</h2>

              {/* 인원수 */}
              <div>
                <label className="block text-sm text-slate-400 mb-2">습격 인원수</label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4].map(num => (
                    <button
                      key={num}
                      onClick={() => setPlayerCount(num)}
                      className={`flex-1 py-2 rounded font-bold transition ${
                        playerCount === num 
                          ? 'bg-yellow-500 text-slate-900' 
                          : 'bg-slate-700 hover:bg-slate-600 text-slate-200'
                      }`}
                    >
                      {num}인
                    </button>
                  ))}
                </div>
              </div>

              {/* 난이도 & 엘리트 도전 토글 */}
              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => setIsHard(!isHard)}
                  className={`py-3 px-4 rounded font-bold flex justify-between items-center transition border ${
                    isHard 
                      ? 'bg-red-950/60 border-red-500 text-red-200' 
                      : 'bg-slate-700/50 border-slate-600 text-slate-400'
                  }`}
                >
                  <span>🔥 어려움 난이도</span>
                  <span className={`w-3 h-3 rounded-full ${isHard ? 'bg-red-500' : 'bg-slate-500'}`}></span>
                </button>
                <button
                  onClick={() => setIsElite(!isElite)}
                  className={`py-3 px-4 rounded font-bold flex justify-between items-center transition border ${
                    isElite 
                      ? 'bg-green-950/60 border-green-500 text-green-200' 
                      : 'bg-slate-700/50 border-slate-600 text-slate-400'
                  }`}
                >
                  <span>🏆 엘리트 도전 달성</span>
                  <span className={`w-3 h-3 rounded-full ${isElite ? 'bg-green-500' : 'bg-slate-500'}`}></span>
                </button>
              </div>

              {/* 주요 목표물 선택 */}
              <div>
                <label className="block text-sm text-slate-400 mb-2">주요 목표물</label>
                <div className="grid grid-cols-2 gap-2">
                  {Object.keys(TARGETS).map(key => (
                    <button
                      key={key}
                      onClick={() => setTargetKey(key)}
                      className={`p-3 rounded text-left transition border ${
                        targetKey === key 
                          ? 'bg-yellow-500/10 border-yellow-500 text-yellow-400' 
                          : 'bg-slate-700/50 border-slate-600 text-slate-300'
                      }`}
                    >
                      <div className="font-bold text-sm">{TARGETS[key].name}</div>
                      <div className="flex justify-between items-end mt-1">
                        <div className="text-xs text-slate-400">
                          ${(isHard ? TARGETS[key].hard : TARGETS[key].normal).toLocaleString()}
                        </div>
                        {TARGETS[key].multiplier > 1.0 && (
                          <div className="text-[10px] text-yellow-500/80 font-bold">
                            보조가치 +{Math.round((TARGETS[key].multiplier - 1) * 100)}%
                          </div>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 2. 사전 조사(정찰)된 목표물 등록 */}
            <div className="bg-slate-800 p-5 rounded-lg shadow space-y-4">
              <div>
                <h2 className="text-lg font-bold text-yellow-400">2. 정찰된 보조 목표물 수량 입력</h2>
                <p className="text-xs text-slate-400 mt-1">이번 습격 정찰에서 발견한 보조 목표물의 총개수를 입력해 주세요.</p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {Object.keys(LOOT_ITEMS).map(itemKey => {
                  const item = LOOT_ITEMS[itemKey];
                  const scoutedCount = scoutedLoot[itemKey];
                  const isLocked = item.requiresMulti && playerCount === 1;

                  return (
                    <div 
                      key={itemKey} 
                      className={`p-3 rounded bg-slate-900 border flex flex-col items-center justify-between text-center ${
                        isLocked ? 'border-slate-800 opacity-20' : 'border-slate-700'
                      }`}
                    >
                      <span className="text-xs font-bold text-slate-200">{item.name}</span>
                      <span className="text-[10px] text-slate-500">${item.value.toLocaleString()}</span>

                      {isLocked ? (
                        <div className="text-[10px] text-red-500 font-bold mt-3">솔로 불가</div>
                      ) : (
                        <div className="mt-3 flex items-center justify-between w-full bg-slate-800 rounded p-1">
                          <button
                            onClick={() => handleScoutedChange(itemKey, -1)}
                            className="w-6 h-6 rounded bg-slate-700 hover:bg-slate-600 text-xs font-bold text-slate-200"
                          >
                            -
                          </button>
                          <span className="text-xs font-black text-yellow-400">{scoutedCount}</span>
                          <button
                            onClick={() => handleScoutedChange(itemKey, 1)}
                            className="w-6 h-6 rounded bg-slate-700 hover:bg-slate-600 text-xs font-bold text-slate-200"
                          >
                            +
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 3. 플레이어 가방 채우기 */}
            <div className="bg-slate-800 p-5 rounded-lg shadow space-y-6">
              <div>
                <h2 className="text-lg font-bold text-yellow-400">3. 가방 채우기</h2>
                <p className="text-xs text-slate-400 mt-1">
                  정찰 입력된 목표물 수량 한도 내에서 플레이어들의 가방에 나눠 담을 수 있습니다.
                </p>
              </div>

              {Array.from({ length: playerCount }).map((_, pIdx) => {
                const currentWeight = getBagWeight(playersLoot[pIdx]);
                return (
                  <div key={pIdx} className="p-4 bg-slate-900/50 rounded-lg border border-slate-700 space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-slate-200">
                        {pIdx === 0 ? "👑 호스트 가방" : `👥 팀원 ${pIdx} 가방`}
                      </span>
                      <div className="text-right">
                        <span className={`text-xs font-bold ${currentWeight >= 100 ? 'text-red-400' : 'text-green-400'}`}>
                          {currentWeight}%
                        </span>
                        <span className="text-xs text-slate-500"> / 100%</span>
                      </div>
                    </div>

                    {/* 가방 바 시각화 */}
                    <div className="w-full bg-slate-700 h-2.5 rounded-full overflow-hidden">
                      <div 
                        className={`h-full transition-all duration-300 ${currentWeight >= 100 ? 'bg-red-500' : 'bg-green-500'}`}
                        style={{ width: `${currentWeight}%` }}
                      ></div>
                    </div>

                    {/* 가방 내 아이템 획득 제어 */}
                    <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-2">
                      {Object.keys(LOOT_ITEMS).map(itemKey => {
                        const item = LOOT_ITEMS[itemKey];
                        const count = playersLoot[pIdx][itemKey] || 0;
                        const isLocked = item.requiresMulti && playerCount === 1;

                        const totalPacked = getTotalPackedAmount(itemKey);
                        const availableStock = scoutedLoot[itemKey] - totalPacked;

                        return (
                          <div 
                            key={itemKey} 
                            className={`p-2 rounded bg-slate-800 border flex flex-col justify-between text-center relative ${
                              isLocked ? 'border-slate-800 opacity-30' : 'border-slate-700'
                            }`}
                          >
                            <div className="text-xs font-bold text-slate-300 truncate">{item.name}</div>
                            <div className="text-[10px] text-slate-500 mt-0.5">
                              남은 수량: <span className="font-bold text-slate-300">{parseFloat(availableStock.toFixed(2))}</span>
                            </div>

                            {isLocked ? (
                              <div className="text-[10px] text-red-400 font-bold mt-2">솔로 불가</div>
                            ) : (
                              <div className="mt-2 flex items-center justify-between bg-slate-900 rounded p-1">
                                <button
                                  onClick={() => handleLootChange(pIdx, itemKey, 'remove')}
                                  className="w-6 h-6 rounded bg-slate-700 hover:bg-slate-600 text-xs font-bold transition text-slate-200"
                                >
                                  -
                                </button>
                                <span className="text-xs font-bold text-yellow-400 px-1">
                                  {count % 1 === 0 ? count : count.toFixed(2)}
                                </span>
                                <button
                                  onClick={() => handleLootChange(pIdx, itemKey, 'add')}
                                  disabled={currentWeight >= 100 || availableStock <= 0}
                                  className="w-6 h-6 rounded bg-slate-700 hover:bg-slate-600 text-xs font-bold transition text-slate-200 disabled:opacity-20 disabled:pointer-events-none"
                                >
                                  +
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 최종 결과 패널 */}
          <div className="space-y-6">
            <div className="bg-slate-800 p-6 rounded-lg shadow-lg border border-yellow-500/30 sticky top-4">
              <h2 className="text-lg font-bold text-yellow-400 mb-4 pb-2 border-b border-slate-700">습격 정산 요약</h2>

              <div className="space-y-3 text-sm">
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">주요 목표물</span>
                  <span className="font-semibold text-slate-200">${primaryValue.toLocaleString()}</span>
                </div>
                
                {/* 보조 목표물 UI 업데이트 (보정치 시각화) */}
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">보조 목표물 합계</span>
                  <div className="text-right">
                    {secondaryMultiplier > 1.0 && (
                      <div className="text-[10px] text-yellow-400 font-bold mb-0.5 animate-pulse">
                        (가치 보정 +{Math.round((secondaryMultiplier - 1) * 100)}% 적용됨)
                      </div>
                    )}
                    <span className="font-semibold text-slate-200">${secondaryTotalValue.toLocaleString()}</span>
                  </div>
                </div>

                <div className="flex justify-between font-bold text-base text-slate-100 pt-2 border-t border-slate-700">
                  <span>총합 획득 금액</span>
                  <span>${totalGross.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-red-400 text-xs">
                  <span>조직원 수수료 (12%)</span>
                  <span>-${fees.toLocaleString()}</span>
                </div>
                <div className="flex justify-between font-black text-lg text-green-400 pt-2 border-t border-slate-700">
                  <span>총 순수익</span>
                  <span>${totalNet.toLocaleString()}</span>
                </div>
              </div>

              {/* 4. 수익 분배 비율 지정 */}
              <div className="mt-6 pt-4 border-t border-slate-700 space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-sm font-bold text-yellow-400">4. 분배 비율 조절 (5% 단위)</h3>
                  <button 
                    onClick={handleEqualDistribute}
                    className="text-xs bg-slate-700 hover:bg-slate-600 text-yellow-400 px-2 py-1 rounded transition"
                  >
                    균등 분배
                  </button>
                </div>

                <div className="space-y-3">
                  {Array.from({ length: playerCount }).map((_, idx) => (
                    <div key={idx} className="flex items-center justify-between bg-slate-900/60 p-2.5 rounded border border-slate-700">
                      <span className="text-xs font-bold text-slate-300">
                        {idx === 0 ? "👑 호스트" : `👥 팀원 ${idx}`}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => adjustCut(idx, -5)}
                          className="w-7 h-7 rounded bg-slate-700 hover:bg-slate-600 text-sm font-bold transition flex items-center justify-center text-slate-200"
                        >
                          -
                        </button>
                        <span className="text-sm font-bold text-yellow-400 w-10 text-center">{cuts[idx]}%</span>
                        <button
                          onClick={() => adjustCut(idx, 5)}
                          className="w-7 h-7 rounded bg-slate-700 hover:bg-slate-600 text-sm font-bold transition flex items-center justify-center text-slate-200"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* 경고 메시지 */}
                <div className="h-6">
                  {!cutsValid && (
                    <div className="text-xs text-red-400 font-bold text-center animate-pulse">
                      ⚠️ 경고: 분배율의 합이 {totalCutsPercentage}% 입니다. (100%여야 함)
                    </div>
                  )}
                </div>
              </div>

              {/* 개인별 수령액 계산 결과 */}
              <div className="mt-2 pt-4 border-t border-slate-700 space-y-3">
                <h3 className="text-sm font-bold text-slate-300">각자 가져가는 최종 몫</h3>
                <div className="space-y-2">
                  {Array.from({ length: playerCount }).map((_, idx) => {
                    const sharePercentage = cuts[idx] || 0;
                    const calculatedShare = Math.round(totalNet * (sharePercentage / 100));
                    const finalWithElite = calculatedShare + eliteBonusAmount;

                    return (
                      <div key={idx} className="bg-slate-900/80 p-3 rounded border border-slate-800 flex justify-between items-center">
                        <div>
                          <div className="text-xs font-bold text-slate-400">
                            {idx === 0 ? "호스트" : `팀원 ${idx}`} ({sharePercentage}%)
                          </div>
                          {isElite && (
                            <span className="text-[10px] text-green-400 font-semibold bg-green-950/40 px-1 rounded">
                              + 엘리트 보너스 포함 (${eliteBonusAmount.toLocaleString()})
                            </span>
                          )}
                        </div>
                        <div className="text-right">
                          <div className="text-sm font-black text-green-400">
                            ${finalWithElite.toLocaleString()}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
