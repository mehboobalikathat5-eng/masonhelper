export const STATE_OPTIONS: ReadonlyArray<readonly [string, string]> = [
  ['आंध्र प्रदेश', 'Andhra Pradesh'], ['अरुणाचल प्रदेश', 'Arunachal Pradesh'], ['असम', 'Assam'], ['बिहार', 'Bihar'], ['छत्तीसगढ़', 'Chhattisgarh'], ['गोवा', 'Goa'], ['गुजरात', 'Gujarat'], ['हरियाणा', 'Haryana'], ['हिमाचल प्रदेश', 'Himachal Pradesh'], ['झारखंड', 'Jharkhand'], ['कर्नाटक', 'Karnataka'], ['केरल', 'Kerala'], ['मध्य प्रदेश', 'Madhya Pradesh'], ['महाराष्ट्र', 'Maharashtra'], ['मणिपुर', 'Manipur'], ['मेघालय', 'Meghalaya'], ['मिज़ोरम', 'Mizoram'], ['नागालैंड', 'Nagaland'], ['ओडिशा', 'Odisha'], ['पंजाब', 'Punjab'], ['राजस्थान', 'Rajasthan'], ['सिक्किम', 'Sikkim'], ['तमिलनाडु', 'Tamil Nadu'], ['तेलंगाना', 'Telangana'], ['त्रिपुरा', 'Tripura'], ['उत्तर प्रदेश', 'Uttar Pradesh'], ['उत्तराखंड', 'Uttarakhand'], ['पश्चिम बंगाल', 'West Bengal'],
]

export const RAJASTHAN_DISTRICT_OPTIONS: ReadonlyArray<readonly [string, string]> = [
  ['अजमेर', 'Ajmer'], ['अलवर', 'Alwar'], ['बालोतरा', 'Balotra'], ['बांसवाड़ा', 'Banswara'], ['बारां', 'Baran'], ['बाड़मेर', 'Barmer'], ['ब्यावर', 'Beawar'], ['भरतपुर', 'Bharatpur'], ['भीलवाड़ा', 'Bhilwara'], ['बीकानेर', 'Bikaner'], ['बूंदी', 'Bundi'], ['चित्तौड़गढ़', 'Chittorgarh'], ['चूरू', 'Churu'], ['दौसा', 'Dausa'], ['डीग', 'Deeg'], ['धौलपुर', 'Dholpur'], ['डीडवाना-कुचामन', 'Didwana-Kuchaman'], ['डूंगरपुर', 'Dungarpur'], ['हनुमानगढ़', 'Hanumangarh'], ['जयपुर', 'Jaipur'], ['जैसलमेर', 'Jaisalmer'], ['जालोर', 'Jalore'], ['झालावाड़', 'Jhalawar'], ['झुंझुनूं', 'Jhunjhunu'], ['जोधपुर', 'Jodhpur'], ['करौली', 'Karauli'], ['खैरथल-तिजारा', 'Khairthal-Tijara'], ['कोटा', 'Kota'], ['कोटपूतली-बहरोड़', 'Kotputli-Behror'], ['नागौर', 'Nagaur'], ['पाली', 'Pali'], ['फलोदी', 'Phalodi'], ['प्रतापगढ़', 'Pratapgarh'], ['राजसमंद', 'Rajsamand'], ['सलूम्बर', 'Salumbar'], ['सवाई माधोपुर', 'Sawai Madhopur'], ['सीकर', 'Sikar'], ['सिरोही', 'Sirohi'], ['श्रीगंगानगर', 'Sri Ganganagar'], ['टोंक', 'Tonk'], ['उदयपुर', 'Udaipur'],
]

export const BHILWARA_SAMITIS: ReadonlyArray<readonly [string, string, ReadonlyArray<string>]> = [
  ['आसीन्द', 'Asind', ['बराणा / Barana', 'सुलवाड़ा / Sulwada', 'बोरेला / Borela', 'बामणी / Bamani', 'दांतड़ा / Dantra', 'दड़ावट / Darawat', 'जालरिया / Jalariya', 'पाण्डरू / Pandaru', 'करजालिया / Karjaliya', 'कटार / Katar', 'मोड़ का निम्बाहेड़ा / Mod Ka Nimbaheda', 'जीवलिया / Jivliya', 'नेगड़िया / Negariya', 'पालड़ी / Paladi', 'रघुनाथपुरा / Raghunathpura', 'झालरा / Jhalara', 'रूपपुरा / Rooppura', 'बागमाली / Bagmali', 'तिलोली / Tiloli', 'राजपुरा / Rajpura', 'मालासेरी / Malaseri', 'कांवलास / Kanwlas', 'ब्राह्मणों की सरेरी / Brahamano ki Sareri', 'दौलतगढ़ / Daulatgarh', 'जिन्द्रास / Jindras', 'लाछुड़ा / Lachhura', 'रतनपुरा (लाछुड़ा) / Ratanpura (Lachhura)']],
  ['करेड़ा', 'Kareda', ['थाणा / Thana', 'धापडा / Dhapada', 'शिवपुर / Shivpur', 'गाजुणा / Gajuna', 'किड़ीमाल / Kidimal', 'नारेली / Nareli', 'चानसेन / Chansen', 'ज्ञानगढ़ / Gyangarh', 'मोटा का खेड़ा / Mota Ka Khera', 'गोरधनपुरा / Gordhanpura', 'सुलिया / Suliya', 'चिताम्बा / Chitamba', 'धुंवाला (क.) / Dhunwala (Kareda)', 'दन्तेड़ी / Dantedi', 'गोरख्या / Gorkhya', 'उदयरामजी का गुढा / Udairamji ka Guda', 'डोडखेड़ा / Dodkheda', 'भभाणा / Bhabhana', 'अलगवास / Alagwas', 'सेहणून्दा / Sehnunda', 'बढ्ढू / Baddhu', 'आमदला / Amdala', 'दहीमथा / Dahimatha', 'जालमपुरा / Jalampura', 'करेड़ा / Karera', 'निम्बाहेड़ा जाटान / Nimbahera Jatan', 'भैरूखेडा उर्फ तख्तपुरा / Bherukheda urf Takhtpura', 'चिलेश्वर / Chileshwar', 'उमरी / Umari', 'रामपुरिया / Rampuriya', 'डेलास / Delas', 'चावण्ड़िया / Chawandiya', 'गोपालपुरा / Gopalpura', 'बेमाली / Bemali', 'लादूवास / Laduwas', 'गराडिया / Garadiya', 'गोविन्दपुरा / Govindpura']],
]

const DISTRICT_LABEL_MAP = new Map<string, string>(
  RAJASTHAN_DISTRICT_OPTIONS.flatMap(([hindi, english]) => {
    const label = `${hindi} (${english})`
    return [
      [hindi, label],
      [english.toLocaleLowerCase(), label],
    ]
  }),
)

/** Format a district name as "हिंदी (English)" while leaving unknown or already formatted values intact. */
export function formatDistrict(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return ''
  return (
    DISTRICT_LABEL_MAP.get(trimmed) ??
    DISTRICT_LABEL_MAP.get(trimmed.toLocaleLowerCase()) ??
    trimmed
  )
}

