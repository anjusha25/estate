/**
 * Indian Country, States / Union Territories, and Districts dataset
 * for single-company Indian real estate operations.
 */

export const DEFAULT_COUNTRY = 'India';

export const INDIAN_STATES_AND_DISTRICTS: Record<string, string[]> = {
  'Andhra Pradesh': ['Anantapur', 'Chittoor', 'East Godavari', 'Guntur', 'Krishna', 'Kurnool', 'Nellore', 'Prakasam', 'Srikakulam', 'Tirupati', 'Vijayawada', 'Visakhapatnam', 'Vizianagaram', 'West Godavari'],
  'Arunachal Pradesh': ['Itanagar', 'Papum Pare', 'Tawang', 'West Kameng', 'East Siang', 'Changlang', 'Lohit'],
  Assam: ['Cachar', 'Dibrugarh', 'Guwahati (Kamrup Metro)', 'Jorhat', 'Kamrup', 'Nagaon', 'Silchar', 'Sonitpur', 'Tinsukia'],
  Bihar: ['Bhagalpur', 'Darbhanga', 'Gaya', 'Muzaffarpur', 'Nalanda', 'Patna', 'Purnia', 'Rohtas', 'Vaishali'],
  Chhattisgarh: ['Bastar', 'Bilaspur', 'Durg', 'Korba', 'Raigarh', 'Raipur', 'Rajnandgaon'],
  Goa: ['North Goa', 'South Goa'],
  Gujarat: ['Ahmedabad', 'Anand', 'Bharuch', 'Bhavnagar', 'Gandhinagar', 'Jamnagar', 'Junagadh', 'Kutch', 'Mehsana', 'Rajkot', 'Surat', 'Vadodara', 'Valsad'],
  Haryana: ['Ambala', 'Faridabad', 'Gurugram', 'Hisar', 'Karnal', 'Kurukshetra', 'Panipat', 'Panchkula', 'Rohtak', 'Sonipat'],
  'Himachal Pradesh': ['Bilaspur', 'Chamba', 'Hamirpur', 'Kangra', 'Kullu', 'Mandi', 'Shimla', 'Solan', 'Una'],
  Jharkhand: ['Bokaro', 'Deoghar', 'Dhanbad', 'East Singhbhum (Jamshedpur)', 'Hazaribagh', 'Ranchi'],
  Karnataka: ['Ballari', 'Belagavi', 'Bengaluru Rural', 'Bengaluru Urban', 'Dakshina Kannada (Mangaluru)', 'Davanagere', 'Dharwad (Hubballi)', 'Kalaburagi', 'Kodagu', 'Mandya', 'Mysuru', 'Shivamogga', 'Tumakuru', 'Udupi'],
  Kerala: [
    'Alappuzha',
    'Ernakulam',
    'Idukki',
    'Kannur',
    'Kasaragod',
    'Kollam',
    'Kottayam',
    'Kozhikode',
    'Malappuram',
    'Palakkad',
    'Pathanamthitta',
    'Thiruvananthapuram',
    'Thrissur',
    'Wayanad',
  ],
  'Madhya Pradesh': ['Bhopal', 'Gwalior', 'Indore', 'Jabalpur', 'Rewa', 'Sagar', 'Satna', 'Ujjain'],
  Maharashtra: ['Ahmednagar', 'Amravati', 'Chhatrapati Sambhajinagar (Aurangabad)', 'Jalgaon', 'Kolhapur', 'Mumbai City', 'Mumbai Suburban', 'Nagpur', 'Nashik', 'Navi Mumbai', 'Palghar', 'Pune', 'Raigad', 'Ratnagiri', 'Sangli', 'Satara', 'Solapur', 'Thane'],
  Manipur: ['Bishnupur', 'Churachandpur', 'Imphal East', 'Imphal West', 'Thoubal'],
  Meghalaya: ['East Khasi Hills (Shillong)', 'Ri-Bhoi', 'West Garo Hills', 'West Jaintia Hills'],
  Mizoram: ['Aizawl', 'Champhai', 'Kolasib', 'Lunglei', 'Serchhip'],
  Nagaland: ['Dimapur', 'Kohima', 'Mokokchung', 'Mon', 'Wokha'],
  Odisha: ['Balasore', 'Cuttack', 'Ganjam', 'Khordha (Bhubaneswar)', 'Puri', 'Sambalpur', 'Sundargarh (Rourkela)'],
  Punjab: ['Amritsar', 'Bathinda', 'Hoshiarpur', 'Jalandhar', 'Ludhiana', 'Mohali (SAS Nagar)', 'Pathankot', 'Patiala'],
  Rajasthan: ['Ajmer', 'Alwar', 'Bikaner', 'Jaipur', 'Jaisalmer', 'Jodhpur', 'Kota', 'Sikar', 'Udaipur'],
  Sikkim: ['Gangtok (East Sikkim)', 'Gyalshing', 'Mangan', 'Namchi'],
  'Tamil Nadu': ['Chengalpattu', 'Chennai', 'Coimbatore', 'Cuddalore', 'Dindigul', 'Erode', 'Kanchipuram', 'Kanniyakumari', 'Madurai', 'Salem', 'Thanjavur', 'Thoothukudi', 'Tiruchirappalli', 'Tirunelveli', 'Tiruppur', 'Vellore'],
  Telangana: ['Adilabad', 'Hyderabad', 'Karimnagar', 'Khammam', 'Medchal-Malkajgiri', 'Nalgonda', 'Nizamabad', 'Rangareddy', 'Sangareddy', 'Warangal'],
  Tripura: ['Dhalai', 'Gomati', 'North Tripura', 'South Tripura', 'West Tripura (Agartala)'],
  'Uttar Pradesh': ['Agra', 'Aligarh', 'Ayodhya', 'Bareilly', 'Gautam Buddha Nagar (Noida)', 'Ghaziabad', 'Gorakhpur', 'Jhansi', 'Kanpur Nagar', 'Lucknow', 'Mathura', 'Meerut', 'Moradabad', 'Prayagraj', 'Varanasi'],
  Uttarakhand: ['Almora', 'Chamoli', 'Dehradun', 'Haridwar', 'Nainital', 'Pauri Garhwal', 'Udham Singh Nagar'],
  'West Bengal': ['Bankura', 'Darjeeling', 'Hooghly', 'Howrah', 'Jalpaiguri', 'Kolkata', 'Murshidabad', 'Nadia', 'North 24 Parganas', 'Paschim Bardhaman', 'Purba Medinipur', 'Siliguri', 'South 24 Parganas'],
  'Andaman and Nicobar Islands': ['Nicobar', 'North and Middle Andaman', 'South Andaman (Port Blair)'],
  Chandigarh: ['Chandigarh'],
  'Dadra and Nagar Haveli and Daman and Diu': ['Dadra and Nagar Haveli', 'Daman', 'Diu'],
  Delhi: ['Central Delhi', 'East Delhi', 'New Delhi', 'North Delhi', 'North East Delhi', 'North West Delhi', 'Shahdara', 'South Delhi', 'South East Delhi', 'South West Delhi', 'West Delhi'],
  'Jammu and Kashmir': ['Anantnag', 'Baramulla', 'Budgam', 'Jammu', 'Kathua', 'Pulwama', 'Srinagar', 'Udhampur'],
  Ladakh: ['Kargil', 'Leh'],
  Lakshadweep: ['Lakshadweep'],
  Puducherry: ['Karaikal', 'Mahe', 'Puducherry', 'Yanam'],
};

export const INDIAN_STATE_LIST: string[] = Object.keys(INDIAN_STATES_AND_DISTRICTS).sort();

export function getDistrictsForState(state: string): string[] {
  return INDIAN_STATES_AND_DISTRICTS[state] ?? [];
}
