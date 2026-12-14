/* ============ first-run demo data ============ */
const SEED = (() => {
  const IMG = './assets/img/';
  const day = (offset) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return d.toISOString().slice(0, 10);
  };
  const at = (offsetDays, hoursAgo) => {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    d.setHours(d.getHours() - (hoursAgo || 0));
    return d.toISOString();
  };

  const reports = [
    {
      id: 'seed-lost-wallet', kind: 'lost', category: 'wallet', mine: true,
      title: 'محفظة جلد بني فيها كروت بنك', titleEn: 'Brown leather wallet with bank cards',
      description: 'محفظة جلد بني غامق، فيها كروت بنك وكارنيه وكارت مواصلات. نزلت من جيبي في المهندسين حوالي شارع جامعة الدول.',
      descriptionEn: 'Dark brown leather wallet holding bank cards, an ID card and a transit card. Slipped out of my pocket in Mohandessin near Gameat El Dowal St.',
      color: 'بني', colorEn: 'brown',
      place: 'شارع جامعة الدول - المهندسين', placeEn: 'Gameat El Dowal St — Mohandessin',
      area: 'mohandessin', lat: 30.0578, lng: 31.2019,
      date: day(-3), photos: [IMG + 'item-wallet.jpg'],
      ownerName: 'أنت', ownerAlias: 'صاحب البلاغ',
      securityQuestions: [
        {q: 'إيه اللون الأساسي للمحفظة؟', qEn: 'What is the wallet’s main colour?', aHash: 'c41e99a19a3621284eb4e2745135185d23e133d8f1b3329d85c24ba7a8da7a78'},
        {q: 'إيه أهم حاجة جوه المحفظة؟', qEn: 'What matters most inside it?', aHash: 'eb8c1ce102ef3b5b7d4424aae99c6bb9f1c735df9a45640c76a61b7096502b61'}
      ],
      status: 'open', createdAt: at(-3, 5), code: 'DW-7K2M'
    },
    {
      id: 'seed-found-wallet', kind: 'found', category: 'wallet', mine: false,
      title: 'محفظة بني لقيتها على الرصيف', titleEn: 'Brown wallet found on the pavement',
      description: 'محفظة جلد بني فيها كروت، لقيتها قدام كافيه في المهندسين ومسلمتهاش لحد. مفيش فلوس كاش ظاهرة، بس الكروت موجودة.',
      descriptionEn: 'Brown leather wallet with cards, found outside a cafe in Mohandessin. No cash visible, the cards are inside.',
      color: 'بني', colorEn: 'brown',
      place: 'كافيه في شارع جامعة الدول - المهندسين', placeEn: 'Cafe on Gameat El Dowal St — Mohandessin',
      area: 'mohandessin', lat: 30.0563, lng: 31.2004,
      date: day(-2), photos: [IMG + 'item-wallet2.jpg'],
      ownerName: 'أحمد ش.', ownerAlias: 'أحمد ش.',
      securityQuestions: [
        {q: 'المحفظة لونها إيه؟', qEn: 'What colour is the wallet?', aHash: 'c41e99a19a3621284eb4e2745135185d23e133d8f1b3329d85c24ba7a8da7a78'},
        {q: 'جواها إيه بالتقريب؟', qEn: 'Roughly what is inside?', aHash: '971e1a84df10a2f9ccf40ba128450a6a972485e53c7e527bfc0d4f1d46c3824b'}
      ],
      status: 'open', createdAt: at(-2, 26), code: 'DW-9PL3'
    },
    {
      id: 'seed-found-keys', kind: 'found', category: 'keys', mine: false,
      title: 'طقم مفاتيح 3 مفاتيح وحلقة حمرا', titleEn: 'Set of 3 keys on a red fob',
      description: 'تلات مفاتيح في حلقة فيها تاج بلاستيك أحمر، لقيتهم على ترابيزة في كافيه في الدقي.',
      descriptionEn: 'Three keys on a ring with a red plastic fob, found on a cafe table in Dokki.',
      color: 'أحمر', colorEn: 'red',
      place: 'كافيه في الدقي', placeEn: 'Cafe in Dokki',
      area: 'dokki', lat: 30.0382, lng: 31.2112,
      date: day(-1), photos: [IMG + 'item-keys2.jpg'],
      ownerName: 'منة ع.', ownerAlias: 'منة ع.',
      securityQuestions: [
        {q: 'كام مفتاح في الطقم؟', qEn: 'How many keys are on the ring?', aHash: '4e07408562bedb8b60ce05c1decfe3ad16b72230967de01f640b7e4729b49fce'},
        {q: 'لون التاج إيه؟', qEn: 'What colour is the fob?', aHash: '3e61ffc846d3c41498b805deddda090ae565f3400db4fdc108d995d5f5279fa2'}
      ],
      status: 'open', createdAt: at(-1, 8), code: 'DW-2QX8'
    },
    {
      id: 'seed-found-phone', kind: 'found', category: 'phone', mine: false,
      title: 'موبايل أسود شاشته متشققة من الركن', titleEn: 'Black phone with a cracked corner',
      description: 'موبايل أسود شاشته متشققة من الركن، لقيت على ترابيزة كافيه في وسط البلد، مقفول بكلمة سر.',
      descriptionEn: 'Black phone, cracked screen corner, found on a cafe table downtown. Locked.',
      color: 'أسود', colorEn: 'black',
      place: 'كافيه في وسط البلد', placeEn: 'Cafe in Downtown Cairo',
      area: 'downtown', lat: 30.0451, lng: 31.2418,
      date: day(-2), photos: [IMG + 'item-phone.jpg'],
      ownerName: 'كريم م.', ownerAlias: 'كريم م.',
      securityQuestions: [
        {q: 'الشق في شاشة الموبايل فين؟', qEn: 'Where is the crack on the screen?', aHash: '7bec91380e1cfe54defea9758f5737190bf959b01008c9bc98318ad016c8df92'},
        {q: 'لون الموبايل إيه؟', qEn: 'What colour is the phone?', aHash: 'cd6e5a8704f9951fb7b3b197569722f8a6973ac3cc1aefe8f4801efc347e7d0e'}
      ],
      status: 'open', createdAt: at(-2, 30), code: 'DW-5TR1'
    },
    {
      id: 'seed-found-bag', kind: 'found', category: 'bag', mine: false,
      title: 'شنطة ظهر كحلي على كرسي كافيه', titleEn: 'Navy backpack on a cafe chair',
      description: 'شنطة ظهر كحلي فيها لابتوب صغير ودفتر، لقيتها على كرسي في مدينة نصر ومشيت أسلمها لإدارة المكان.',
      descriptionEn: 'Navy backpack with a small laptop and a notebook, found on a chair in Nasr City and handed to the venue manager.',
      color: 'كحلي', colorEn: 'navy',
      place: 'كافيه في مدينة نصر', placeEn: 'Cafe in Nasr City',
      area: 'nasr', lat: 30.0521, lng: 31.3691,
      date: day(-3), photos: [IMG + 'item-bag.jpg'],
      ownerName: 'يوسف ح.', ownerAlias: 'يوسف ح.',
      securityQuestions: [
        {q: 'جوه الشنطة إيه؟', qEn: 'What is inside the bag?', aHash: 'fe1966fd0299a9d23c9ce6aec2d8a55c61ca84714900fade492e057b8f566e16'},
        {q: 'لون الشنطة إيه؟', qEn: 'What colour is the bag?', aHash: '2c216de971c483e59d619abac9edf62ac070b6fcb39b58e3db84c5ae88140b0b'}
      ],
      status: 'open', createdAt: at(-3, 12), code: 'DW-8HN4'
    },
    {
      id: 'seed-found-cat', kind: 'found', category: 'pet', mine: false,
      title: 'قطة برتقالية قدام عمارة في المعادي', titleEn: 'Orange cat by a building in Maadi',
      description: 'قطة برتقالية صغيرة قعدة قدام باب عمارة في المعادي من يومين، شكلها متعودة على البيت وفيها طوق رمادي.',
      descriptionEn: 'Small orange cat sitting by a building entrance in Maadi for two days, clearly house-trained, wearing a grey collar.',
      color: 'برتقالي', colorEn: 'orange',
      place: 'شارع 9 - المعادي', placeEn: 'Street 9 — Maadi',
      area: 'maadi', lat: 29.9608, lng: 31.2575,
      date: day(-2), photos: [IMG + 'item-cat.jpg'],
      ownerName: 'سارة ل.', ownerAlias: 'سارة ل.',
      securityQuestions: [
        {q: 'في طوق في رقبة القطة؟', qEn: 'Is the cat wearing a collar?', aHash: '682d788f24a104639e381de2113668144a56f9d54b548a4bf8cc3c5a7ba09a5b'},
        {q: 'القطة لونها إيه؟', qEn: 'What colour is the cat?', aHash: '13cddea6c182b580abcc58643abf13096a8ce206d4cb49468d60ad9a8597f8e8'}
      ],
      status: 'open', createdAt: at(-2, 20), code: 'DW-3BV6'
    },
    {
      id: 'seed-found-docs', kind: 'found', category: 'docs', mine: false,
      title: 'فولدر مستندات على النجيلة', titleEn: 'Document folder on the grass',
      description: 'فولدر بلاستيك شفاف فيه ورق رسمي وشهادة، لقيته على النجيلة جنب حديقة في التجمع الخامس.',
      descriptionEn: 'Clear plastic folder with official papers and a certificate, found on the grass by a park in the Fifth Settlement.',
      color: 'شفاف', colorEn: 'clear',
      place: 'حديقة في التجمع الخامس', placeEn: 'Park in Fifth Settlement',
      area: 'tagamoa', lat: 30.0072, lng: 31.4899,
      date: day(-4), photos: [IMG + 'item-docs.jpg'],
      ownerName: 'مصطفى ر.', ownerAlias: 'مصطفى ر.',
      securityQuestions: [
        {q: 'الورق ده بيخص إيه؟', qEn: 'What is the paperwork for?', aHash: '29451fd436cdea8d34d2697c9313c9efcafdd1a21bcf1ca22d505b2c0f72d692'},
        {q: 'الفولدر لونه إيه؟', qEn: 'What colour is the folder?', aHash: '6faff627be81ab25ef884c1d516eaa3799dc92d5f26351f23dad972883d99d1f'}
      ],
      status: 'open', createdAt: at(-4, 9), code: 'DW-6CJ9'
    },
    {
      id: 'seed-found-watch', kind: 'found', category: 'watch', mine: false,
      title: 'ساعة يد بحزام جلد أسود', titleEn: 'Wristwatch with a black leather strap',
      description: 'ساعة ستانلس بحزام جلد أسود، لقيتها في حمام مول في الزمالك ومسلمتها للأمن.',
      descriptionEn: 'Stainless steel watch with a black leather strap, found in a mall restroom in Zamalek and handed to security.',
      color: 'فضي', colorEn: 'silver',
      place: 'مول في الزمالك', placeEn: 'Mall in Zamalek',
      area: 'zamalek', lat: 30.0610, lng: 31.2202,
      date: day(-6), photos: [IMG + 'item-watch.jpg'],
      ownerName: 'هشام ب.', ownerAlias: 'هشام ب.',
      securityQuestions: [
        {q: 'الساعة بحزام إيه؟', qEn: 'What kind of strap?', aHash: '5acf8e5c71ae941ca893e957a3f5404524afc33b21dceed0cab42fbf3cc78f83'},
        {q: 'الساعة لونها إيه؟', qEn: 'What colour is the watch?', aHash: 'f89475795fc441c167b232f0b7b7a3089d0ffba3295f1c78dd20749bf1ca5abe'}
      ],
      status: 'open', createdAt: at(-6, 14), code: 'DW-4MZ2'
    },
    {
      id: 'seed-found-glasses', kind: 'found', category: 'glasses', mine: false,
      title: 'نظارة طبية فريم أسود', titleEn: 'Black-framed eyeglasses',
      description: 'نظارة طبية فريم أسود، سبتها على ترابيزة في كافيه في مصر الجديدة.',
      descriptionEn: 'Black-framed prescription glasses left on a cafe table in Heliopolis.',
      color: 'أسود', colorEn: 'black',
      place: 'كافيه في مصر الجديدة', placeEn: 'Cafe in Heliopolis',
      area: 'heliopolis', lat: 30.0906, lng: 31.3225,
      date: day(-1), photos: [IMG + 'item-glasses.jpg'],
      ownerName: 'ندى ف.', ownerAlias: 'ندى ف.',
      securityQuestions: [
        {q: 'الفريم لونه إيه؟', qEn: 'What colour is the frame?', aHash: 'cd6e5a8704f9951fb7b3b197569722f8a6973ac3cc1aefe8f4801efc347e7d0e'},
        {q: 'النظارة طبية ولا شمس؟', qEn: 'Prescription or sunglasses?', aHash: '5fc31b96061ccf86920903afe1ebdb4e6bfabca0e5c21a932d5d4dcbbf67f06d'}
      ],
      status: 'open', createdAt: at(-1, 3), code: 'DW-1WK5'
    },
    {
      id: 'seed-found-earbuds', kind: 'found', category: 'audio', mine: false,
      title: 'علبة سماعات بيضا في جيم', titleEn: 'White earbuds case at a gym',
      description: 'علبة سماعات لاسلكية بيضا، لقيتها على الأرض في جيم في الشيخ زايد.',
      descriptionEn: 'White wireless earbuds case found on the floor of a gym in Sheikh Zayed.',
      color: 'أبيض', colorEn: 'white',
      place: 'جيم في الشيخ زايد', placeEn: 'Gym in Sheikh Zayed',
      area: 'zayed', lat: 30.0142, lng: 30.9761,
      date: day(-5), photos: [IMG + 'item-earbuds.jpg'],
      ownerName: 'طارق ص.', ownerAlias: 'طارق ص.',
      securityQuestions: [
        {q: 'العلبة لونها إيه؟', qEn: 'What colour is the case?', aHash: '4b16bae85267b5931f08eeac39dfe3c20ebd92b33ccb7da81a0c6a1a1acbc7b0'},
        {q: 'لقيتها فين؟', qEn: 'Where was it found?', aHash: '72df890caf2377705065481e1d48c3f6a5150d0727cb676a608b9f69404f9aa9'}
      ],
      status: 'open', createdAt: at(-5, 11), code: 'DW-0GT7'
    },
    {
      id: 'seed-found-bag2', kind: 'found', category: 'bag', mine: false,
      title: 'شنطة قماش بيج فيها محفظة صغيرة', titleEn: 'Beige tote with a small wallet inside',
      description: 'شنطة قماش بيج بحزام بني، جواها محفظة صغيرة وكروت، لقيتها على كرسي في كافيه في مدينة نصر.',
      descriptionEn: 'Beige canvas tote with a brown strap, holding a small wallet and cards, found on a cafe chair in Nasr City.',
      color: 'بيج', colorEn: 'beige',
      place: 'كافيه في مدينة نصر', placeEn: 'Cafe in Nasr City',
      area: 'nasr', lat: 30.0498, lng: 31.3662,
      date: day(-4), photos: [IMG + 'item-bag2.jpg'],
      ownerName: 'داليا ن.', ownerAlias: 'داليا ن.',
      securityQuestions: [
        {q: 'جوه الشنطة إيه؟', qEn: 'What is inside?', aHash: '6445bf3aa5656eb0e6d82f23061f670943296e606f81925eae1d90ab48149e0d'},
        {q: 'لون الشنطة إيه؟', qEn: 'What colour is the bag?', aHash: '7ec8943cb7ac727936dad89d285101853d8bb2dfc261857349af00533837bb1e'}
      ],
      status: 'open', createdAt: at(-4, 17), code: 'DW-7YL8'
    },
    {
      id: 'seed-lost-phone', kind: 'lost', category: 'phone', mine: false,
      title: 'موبايل رمادي ضاع في حديقة', titleEn: 'Grey phone lost in a park',
      description: 'موبايل رمادي بكفر شفاف، غالبًا وقع مني وأنا بجري في حديقة في 6 أكتوبر.',
      descriptionEn: 'Grey phone in a clear case, probably dropped while running in a park in 6th of October.',
      color: 'رمادي', colorEn: 'grey',
      place: 'حديقة في 6 أكتوبر', placeEn: 'Park in 6th of October',
      area: 'october', lat: 29.9291, lng: 30.9201,
      date: day(-2), photos: [IMG + 'item-phone2.jpg'],
      ownerName: 'إسلام ط.', ownerAlias: 'إسلام ط.',
      securityQuestions: [{q: 'لون الموبايل؟', qEn: 'Phone colour?', aHash: '682d788f24a104639e381de2113668144a56f9d54b548a4bf8cc3c5a7ba09a5b'}],
      status: 'open', createdAt: at(-2, 6), code: 'DW-9FD3'
    },
    {
      id: 'seed-lost-keys', kind: 'lost', category: 'keys', mine: false,
      title: 'مفاتيح شقة ومكتب في حلقة واحدة', titleEn: 'Flat and office keys on one ring',
      description: 'تلات مفاتيح في حلقة معدنية، فيهم مفتاح شقة ومفتاح مكتب، ضاعوا في شبرا.',
      descriptionEn: 'Three keys on a metal ring, including a flat key and an office key, lost in Shubra.',
      color: 'فضي', colorEn: 'silver',
      place: 'شبرا الخيمة', placeEn: 'Shubra',
      area: 'shubra', lat: 30.1128, lng: 31.2458,
      date: day(-5), photos: [IMG + 'item-keys.jpg'],
      ownerName: 'محمود ع.', ownerAlias: 'محمود ع.',
      securityQuestions: [{q: 'كام مفتاح؟', qEn: 'How many keys?', aHash: '4e07408562bedb8b60ce05c1decfe3ad16b72230967de01f640b7e4729b49fce'}],
      status: 'open', createdAt: at(-5, 4), code: 'DW-2RB4'
    },
    {
      id: 'seed-lost-bag', kind: 'lost', category: 'bag', mine: false,
      title: 'شنطة ظهر سودا فيها كتب', titleEn: 'Black backpack with books',
      description: 'شنطة ظهر سودا فيها كتب جامعة ولابتوب، ضاعت في مدينتي قريب من المول.',
      descriptionEn: 'Black backpack with university books and a laptop, lost in Madinaty near the mall.',
      color: 'أسود', colorEn: 'black',
      place: 'مدينتي - جنب المول', placeEn: 'Madinaty — near the mall',
      area: 'madinaty', lat: 30.0908, lng: 31.6312,
      date: day(-1), photos: [IMG + 'item-bag.jpg'],
      ownerName: 'أميرة س.', ownerAlias: 'أميرة س.',
      securityQuestions: [{q: 'جوه الشنطة إيه؟', qEn: 'What is inside?', aHash: '7dec143e591a08e870fa7dcef09a53233dcbd3c2515ae1a9a0b9f3c3bf67bfed'}],
      status: 'open', createdAt: at(-1, 16), code: 'DW-6NV1'
    },
    {
      id: 'seed-lost-glasses', kind: 'lost', category: 'glasses', mine: false,
      title: 'نظارة شمس فريم أسود', titleEn: 'Black-framed sunglasses',
      description: 'نظارة شمس فريم أسود، ضاعت على الكورنيش في الإسكندرية.',
      descriptionEn: 'Black-framed sunglasses lost on the Corniche in Alexandria.',
      color: 'أسود', colorEn: 'black',
      place: 'كورنيش الإسكندرية', placeEn: 'Alexandria Corniche',
      area: 'alexandria', lat: 31.2010, lng: 29.9170,
      date: day(-7), photos: [IMG + 'item-glasses.jpg'],
      ownerName: 'زياد م.', ownerAlias: 'زياد م.',
      securityQuestions: [{q: 'الفريم لونه إيه؟', qEn: 'Frame colour?', aHash: 'cd6e5a8704f9951fb7b3b197569722f8a6973ac3cc1aefe8f4801efc347e7d0e'}],
      status: 'open', createdAt: at(-7, 22), code: 'DW-8PL0'
    }
  ];

  const threads = [
    {
      id: 'seed-thread-1', reportId: 'seed-lost-wallet', otherId: 'seed-found-wallet',
      score: 88, createdAt: at(-1, 30), lastMessageAt: at(0, 2), unread: 1,
      status: 'open', handoverCode: 'DWR-4821', otherAlias: 'أحمد ش.'
    }
  ];

  const messages = [
    {id: 'seed-m1', threadId: 'seed-thread-1', from: 'sys', text: 'محادثة تجريبية على الجهاز — اتفتحت بعد التحقق من الملكية', at: at(-1, 30)},
    {id: 'seed-m2', threadId: 'seed-thread-1', from: 'them', text: 'أهلاً، أنا لقيت محفظة بني في المهندسين امبارح، شكلها فيها كروت. لو هي بتاعتك قولي وأنا أظبط معاك.', at: at(-1, 29)},
    {id: 'seed-m3', threadId: 'seed-thread-1', from: 'me', text: 'أهلاً! أيوة هي بتاعتي، محفظة جلد بني فيها كروت بنك وكارنيه. أنا ساكن قريب وممكن أعدي أي وقت بعد 6.', at: at(-1, 26)},
    {id: 'seed-m4', threadId: 'seed-thread-1', from: 'them', text: 'تمام. نتقابل قدام الكافيه في شارع جامعة الدول الساعة 7، ونمسح الكود وخلصنا.', at: at(0, 2)}
  ];

  async function seedIfEmpty(){
    const done = await DB.kvGet('seeded', false);
    if(done) return false;
    for(const r of reports) await DB.put('reports', r);
    for(const th of threads) await DB.put('threads', th);
    for(const m of messages) await DB.put('messages', m);
    await DB.kvSet('seeded', true);
    return true;
  }

  return {seedIfEmpty, reports};
})();
