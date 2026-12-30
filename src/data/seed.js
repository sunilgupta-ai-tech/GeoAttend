// Dummy seed data for local demo. Replace with HRMS import in production.
// Hierarchy: Department -> District -> Block/Circle -> Office/School/Hospital -> Employee
const locations = [
  { id: 'loc-dept-hq', name: 'Department HQ, Ranchi', type: 'office', district: 'Ranchi', block: 'Ranchi Sadar', parentId: null, lat: 23.3700, lng: 85.3250, radiusMeters: 500 },
  { id: 'loc-ranchi-dc', name: 'District Office, Ranchi', type: 'office', district: 'Ranchi', block: 'Ranchi Sadar', parentId: 'loc-dept-hq', lat: 23.3441, lng: 85.3096, radiusMeters: 500 },
  { id: 'loc-kanke-block', name: 'Block Office, Kanke', type: 'office', district: 'Ranchi', block: 'Kanke', parentId: 'loc-ranchi-dc', lat: 23.4300, lng: 85.3300, radiusMeters: 500 },
  { id: 'loc-hazaribagh-dc', name: 'District Office, Hazaribagh', type: 'office', district: 'Hazaribagh', block: 'Hazaribagh Sadar', parentId: 'loc-dept-hq', lat: 23.9925, lng: 85.3637, radiusMeters: 500 },
  { id: 'loc-govt-school-1', name: 'Govt High School, Namkum', type: 'school', district: 'Ranchi', block: 'Namkum', parentId: 'loc-ranchi-dc', lat: 23.3000, lng: 85.3800, radiusMeters: 500 },
  { id: 'loc-phc-1', name: 'Primary Health Centre, Mandar', type: 'hospital', district: 'Ranchi', block: 'Mandar', parentId: 'loc-ranchi-dc', lat: 23.4700, lng: 85.1200, radiusMeters: 500 },
  { id: 'loc-circle-1', name: 'Circle Office, Dhanbad', type: 'office', district: 'Dhanbad', block: 'Dhanbad Sadar', parentId: 'loc-dept-hq', lat: 23.7957, lng: 86.4304, radiusMeters: 500 },
];

const firstNames = ['Amit','Priya','Rahul','Sunita','Vikash','Anjali','Manoj','Kavita','Sanjay','Rekha','Deepak','Pooja','Arjun','Neha','Ramesh','Seema','Kiran','Ajay','Divya','Nitin','Shanti','Ravi','Meena','Suresh','Geeta','Pankaj','Ritu','Ashok','Nisha','Binod'];
const lastNames = ['Kumar','Devi','Singh','Mahato','Oraon','Kumari','Prasad','Sahu','Verma','Munda'];

function seed() {
  const users = [
    { id: 'usr-admin', name: 'Department Admin (Demo)', mobile: '9999999999', employeeCode: 'ADMIN001', role: 'admin', locationId: 'loc-dept-hq', aadhaarLast4: '0001', status: 'approved', authMode: 'aadhaar_face', deviceId: null },
    { id: 'usr-nodal', name: 'District Nodal Officer (Demo)', mobile: '8888888888', employeeCode: 'NODAL001', role: 'nodal', locationId: 'loc-ranchi-dc', aadhaarLast4: '0002', status: 'approved', authMode: 'aadhaar_face', deviceId: null },
    { id: 'usr-emp-1', name: 'Demo Employee', mobile: '7777777777', employeeCode: 'EMP001', role: 'employee', locationId: 'loc-ranchi-dc', aadhaarLast4: '0003', status: 'approved', authMode: 'aadhaar_face', deviceId: null },
  ];
  for (let i = 0; i < 30; i += 1) {
    const loc = locations[i % locations.length];
    users.push({
      id: `usr-emp-${i + 2}`,
      name: `${firstNames[i]} ${lastNames[i % lastNames.length]}`,
      mobile: `90000000${String(i + 10)}`,
      employeeCode: `EMP${String(i + 2).padStart(3, '0')}`,
      role: 'employee',
      locationId: loc.id,
      aadhaarLast4: String(1000 + i),
      status: i < 27 ? 'approved' : 'pending',
      authMode: i % 2 === 0 ? 'aadhaar_face' : 'own_face',
      deviceId: null,
    });
  }
  return {
    locations: JSON.parse(JSON.stringify(locations)),
    users,
    attendance: [],
    exceptions: [],
    auditLog: [],
    otps: {},
  };
}

module.exports = { seed, locations };
