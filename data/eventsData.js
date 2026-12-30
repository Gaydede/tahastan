/**
 * TAHASTAN - Karanlık Fantezi Olay Kartları (Veri Odaklı)
 * Lanetli bölgelerden geçerken veya yolda tetiklenen dokunmatik seçim kartları.
 */

export const DARK_EVENTS = [
  {
    id: 'batik_kervan',
    zoneIds: ['aglayan_bataklik'],
    title: 'Sisteki Batık Kervan',
    eyebrow: 'AĞLAYAN BATAKLIK · KEŞİF',
    description:
      'Diz boyu çamura saplanmış, feneri hâlâ soluk yeşil yanan bir tüccar arabası buldun. Etrafında ağır bir kükürt kokusu var ve sisin içinden fısıltılar geliyor.',
    choices: [
      {
        label: '⚔ Sandıkları zorla aç (Riskli Ödül)',
        hint: 'Yüksek altın/mal şansı, ancak moral veya can kaybı riski.',
        outcomes: [
          {
            weight: 0.6,
            text: 'Paslı kilidi kırdınız! Sandıktan gümüş sikkeler ve ıslanmamış baharat çuvalları çıktı.',
            effects: { gold: 95, good: { id: 'baharat', qty: 1 }, morale: 4 },
          },
          {
            weight: 0.4,
            text: 'Sandık açılır açılmaz zehirli bir bataklık gazı patladı. Birkaç gümüş kaptınız ama birlik sarsıldı.',
            effects: { gold: 35, morale: -12, hp: -15 },
          },
        ],
      },
      {
        label: '🍞 Bataklık ruhlarına erzak bırak ve geç',
        hint: '-4 Erzak karşılığında güvenli geçiş ve moral artışı.',
        requires: { food: 4 },
        outcomes: [
          {
            weight: 1,
            text: 'Suyun kenarına ekmek ve tahıl bıraktınız. Fısıltılar dindi, sis önünüzde aralandı.',
            effects: { food: -4, morale: 8 },
          },
        ],
      },
      {
        label: '🏃 Dokunmadan sessizce uzaklaş',
        hint: 'Güvenli seçenek, hafif moral düşüşü.',
        outcomes: [
          {
            weight: 1,
            text: 'Askerlerin arkalarına bakmadan hızlıca uzaklaştı. Kimse lanetli ganimeti kurcalamak istemedi.',
            effects: { morale: -4 },
          },
        ],
      },
    ],
  },
  {
    id: 'kemik_sunagi',
    zoneIds: ['aglayan_bataklik', 'kul_yarigi'],
    title: 'Eski Sancaktarın Sunağı',
    eyebrow: 'LANETLİ BÖLGE · AYİN',
    description:
      'Kırık kılıçlardan örülmüş bir sunağın dibinde, hâlâ diri duran karanlık bir sancak dikili. Askerlerin ürpererek gözlerini senden ayırmıyor.',
    choices: [
      {
        label: '🔥 Sunağı meşaleyle yak ve ganimeti al',
        hint: 'Birlik tecrübesi ve altın, ancak lanet riski.',
        outcomes: [
          {
            weight: 0.55,
            text: 'Alevler yükseldikçe ağır sis dağıldı. Küllerin arasından iyi işlenmiş demir ve altın çıktı; askerlerin cesaretlendi.',
            effects: { gold: 65, good: { id: 'demir', qty: 2 }, xpAll: 18, morale: 10 },
          },
          {
            weight: 0.45,
            text: 'Kara duman birliğini sardı. Kâbus gibi bir soğuk kemiklerinize işledi.',
            effects: { morale: -14, hp: -12, xpAll: 10 },
          },
        ],
      },
      {
        label: '🛡 Eski savaşçılara saygı duruşu yap',
        hint: 'Küçük altın adak (-25 Altın) ile güçlü moral ve koruma.',
        requires: { gold: 25 },
        outcomes: [
          {
            weight: 1,
            text: 'Sunağa birkaç sikke bıraktın. Sis bir anlığına aydınlandı ve kayıp bir paralı asker gölgelerden çıkıp birliğine katıldı.',
            effects: { gold: -25, morale: 12, recruit: { id: 'demir_acemi', qty: 1 } },
          },
        ],
      },
      {
        label: '↩ Yolu uzatıp çevresinden dolaş',
        hint: 'Erzak harcar (-3 Erzak), risk almazsın.',
        outcomes: [
          {
            weight: 1,
            text: 'Lanetli sunaktan uzak durmak için saatlerce dolandınız. Güvenli ama yorucu bir yürüyüştü.',
            effects: { food: -3, morale: -2 },
          },
        ],
      },
    ],
  },
  {
    id: 'kozlu_ocak',
    zoneIds: ['kul_yarigi'],
    title: 'Kül Yarığı’nın Sönmeyen Ocağı',
    eyebrow: 'KÜL YARIĞI · TEHLİKE',
    description:
      'Çatlak kayaların arasından yükselen kızıl bir sıcaklıkla karşılaştınız. Terk edilmiş bir demirci ocağında yarı dövülmüş kara çelik silahlar parlıyor.',
    choices: [
      {
        label: '⚒ Sıcak ocağa girip silahları topla',
        hint: 'Değerli Dövme Silah ve altın kazanma şansı, yanık riski.',
        outcomes: [
          {
            weight: 0.65,
            text: 'Kızıl korların arasından kusursuz bir Dövme Silah sandığı çıkardınız! Şehirlerde yüksek fiyata satılabilir.',
            effects: { good: { id: 'silah', qty: 1 }, gold: 45, xpAll: 15 },
          },
          {
            weight: 0.35,
            text: 'Kül fırtınası aniden bastırdı! Silahı kurtardınız ama yolculuk birliğini hırpaladı.',
            effects: { good: { id: 'silah', qty: 1 }, hp: -18, morale: -10 },
          },
        ],
      },
      {
        label: '🔥 Kamp kurup ısın ve dinlen',
        hint: 'Soğuktan donmuş birliğin moralini toparlar (-2 Erzak).',
        outcomes: [
          {
            weight: 1,
            text: 'Ocağın kenarında ısınıp kuru et yediniz. Karanlık bozkırda kısa bir nefes aldınız.',
            effects: { food: -2, hp: 14, morale: 10 },
          },
        ],
      },
    ],
  },
  {
    id: 'kayip_parali_asker',
    zoneIds: ['road'],
    title: 'Yol Kenarında Yaralı Savaşçı',
    eyebrow: 'KARANLIK YOL · KARŞILAŞMA',
    description:
      'Kırık kalkanına yaslanmış yaralı bir paralı asker yol kenarında yardım istiyor. Haydut pususundan sağ kurtulmuş gibi görünüyor.',
    choices: [
      {
        label: '🩹 Erzak ve sargı paylaş (-4 Erzak)',
        hint: 'İyileşirse birliğine katılabilir.',
        requires: { food: 4 },
        outcomes: [
          {
            weight: 0.75,
            text: 'Savaşçı minnetle ayağa kalktı ve kılıcını senin sancağına adadı!',
            effects: { food: -4, morale: 8, recruit: { id: 'demir_piyade', qty: 1 } },
          },
          {
            weight: 0.25,
            text: 'Yaralarını sardınız; sana teşekkür edip kese dolusu sikke bıraktı ve yoluna devam etti.',
            effects: { food: -4, gold: 55, morale: 6 },
          },
        ],
      },
      {
        label: '💰 Eşyalarını al ve yoluna devam et',
        hint: 'Hızlı altın ama moral düşer.',
        outcomes: [
          {
            weight: 1,
            text: 'Savaşçının kesesini aldın. Askerlerinden bazıları bu acımasızlıktan hoşlanmadı.',
            effects: { gold: 48, morale: -9 },
          },
        ],
      },
      {
        label: '🚶 Görmezden gel',
        hint: 'Hiçbir kaynak harcamazsın.',
        outcomes: [
          {
            weight: 1,
            text: 'Sancağını indirip yoluna devam ettin. Karanlık diyarda herkes kendi başının çaresine bakar.',
            effects: { morale: -2 },
          },
        ],
      },
    ],
  },
  {
    id: 'gumruk_devriyesi',
    zoneIds: ['caravan'],
    title: 'Kraliyet Gümrük Kontrolü',
    eyebrow: 'TİCARET RİSKİ · KONTROL',
    description:
      'Yüklü kervanının önü zırhlı vergi muhafızları tarafından kesildi. Komutan, yük arabalarının mühürlü geçiş harcı ödemesini istiyor.',
    choices: [
      {
        label: '💰 Geçiş harcını öde (-45 Altın)',
        hint: 'Güvenli geçiş; kargon zarar görmez.',
        requires: { gold: 45 },
        outcomes: [
          {
            weight: 1,
            text: 'Sikkeleri uzattın; muhafızlar mührü basıp yolu açtı. Kârından biraz gitti ama malların güvende.',
            effects: { gold: -45, morale: 2 },
          },
        ],
      },
      {
        label: '🎭 Sahte tüccar belgesiyle blöf yap (Riskli)',
        hint: 'Başarılı olursa bedava geçiş; yakalanırsan ağır ceza & kargo kaybı!',
        outcomes: [
          {
            weight: 0.5,
            text: 'Soğukkanlı duruşun işe yaradı! Komutan selam verip geçiş izni verdi.',
            effects: { morale: 6, xpAll: 10 },
          },
          {
            weight: 0.5,
            text: 'Blöfün ortaya çıktı! Muhafızlar rüşvet olarak yükünden bir kısmına ve kesenden altına el koydu.',
            effects: { gold: -75, loseCargoPct: 0.25, morale: -8 },
          },
        ],
      },
      {
        label: '📦 Yükten bir sandık bırakıp hızla ayrıl',
        hint: 'Altın ödemezsin ama kargodan mal eksilir.',
        outcomes: [
          {
            weight: 1,
            text: 'En üstteki mallardan birkaçını vergi niyetine bıraktın ve kervanı hızla sürdün.',
            effects: { loseCargoPct: 0.2, morale: -3 },
          },
        ],
      },
    ],
  },
  {
    id: 'kirilan_tekerlek',
    zoneIds: ['caravan'],
    title: 'Ağır Yükte Kırılan Tekerlek',
    eyebrow: 'TİCARET RİSKİ · ARIZA',
    description:
      'Kervanının ağırlığı yüzünden yük arabasının dingili çamurlu yolda kırıldı. Yakınlardaki tepelerde gözlemci haydut silüetleri seçiliyor!',
    choices: [
      {
        label: '🛠 Hızlı tamirat ve nöbet tut (-5 Erzak)',
        hint: 'Kargoyu tamamen kurtarır ama erzak ve zaman harcar.',
        requires: { food: 5 },
        outcomes: [
          {
            weight: 1,
            text: 'Askerlerin kalkan duvarı kurarken arabayı onardınız. Tek bir çuval bile kaybetmeden yola devam ettiniz!',
            effects: { food: -5, xpAll: 12, morale: 4 },
          },
        ],
      },
      {
        label: '🏃 Fazla yükü atıp hemen uzaklaş',
        hint: 'Kargonun %30’u geride kalır ama tehlikeden sıyrılırsın.',
        outcomes: [
          {
            weight: 1,
            text: 'Ağır sandıkları yol kenarına bırakıp hızla uzaklaştınız. Haydutlar arkadan yetişemedi.',
            effects: { loseCargoPct: 0.3, morale: -5 },
          },
        ],
      },
    ],
  },
  {
    id: 'kacakci_rotasi',
    zoneIds: ['caravan'],
    title: 'Kaçakçının Gizli Kestirmesi',
    eyebrow: 'TİCARET RİSKİ · FIRSAT',
    description:
      'Pelerinli bir kılavuz, kervanını dağ geçidinden geçirip değerli kaçak mal satmayı teklif ediyor. Ancak geçit pusuya açık görünüyor.',
    choices: [
      {
        label: '💎 60 Altına gizli ipek/baharat sandığı al (Riskli)',
        hint: 'Büyük kâr fırsatı, ancak sahte mal veya pusu riski var!',
        requires: { gold: 60 },
        outcomes: [
          {
            weight: 0.62,
            text: 'Sandık ağzına kadar saf Altın İpek dolu! İhtiyaç duyan bir şehirde servet değerinde satabilirsin.',
            effects: { gold: -60, good: { id: 'ipek', qty: 2 }, morale: 5 },
          },
          {
            weight: 0.38,
            text: 'Sandık yarım çıktı ve kılavuz gecenin karanlığında sıvıştı! Kervanın tuzağa düşmeden geri döndü.',
            effects: { gold: -60, morale: -8, hp: -10 },
          },
        ],
      },
      {
        label: '🛡 Teklifi reddet ve ana yoldan devam et',
        hint: 'Sıfır risk.',
        outcomes: [
          {
            weight: 1,
            text: 'Şüpheli kılavuzu geri çevirip güvenli ticaret yolunda ilerlediniz.',
            effects: { morale: 2 },
          },
        ],
      },
    ],
  },
];
