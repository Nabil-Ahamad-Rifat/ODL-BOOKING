const fetch = globalThis.fetch;
const base = 'http://127.0.0.1:4000/api/v1';

async function testAll() {
  console.log('=== START COMPREHENSIVE API INTEGRATION TEST ===\n');

  // 1. Health Check
  console.log('1. Testing Health Check...');
  const health = await fetch(`${base}/health`);
  console.log(`[Health] Status: ${health.status}, Body:`, await health.json());

  // 2. Authentication Bypass / Protection Check
  console.log('\n2. Testing route protection (Accessing resources without token)...');
  const protectCheck = await fetch(`${base}/resources`);
  console.log(`[Protect] Status: ${protectCheck.status} (Expected: 401)`);
  if (protectCheck.status !== 401) {
    throw new Error('Route protection test failed! Expected status 401.');
  }

  // 3. Register
  console.log('\n3. Registering a new organization & admin...');
  const orgName = `org-${Date.now()}`;
  const register = await fetch(`${base}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      organization: { name: orgName, timezone: 'UTC' },
      admin: { email: 'admin@test.com', password: 'Password123!', role: 'ORG_ADMIN' },
    }),
  });
  const regResult = await register.json();
  console.log(`[Register] Status: ${register.status}, Body:`, regResult);
  if (register.status !== 201) {
    throw new Error(`Register failed with status ${register.status}`);
  }

  // 4. Login
  console.log('\n4. Logging in as admin...');
  const login = await fetch(`${base}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ organizationName: orgName, email: 'admin@test.com', password: 'Password123!' }),
  });
  const loginResult = await login.json();
  console.log(`[Login] Status: ${login.status}, Body:`, loginResult);
  if (login.status !== 200) {
    throw new Error(`Login failed with status ${login.status}`);
  }

  const token = loginResult.data.token;
  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  };

  // 5. Get Organization Profile
  console.log('\n5. Getting organization profile...');
  const orgMe = await fetch(`${base}/organizations/me`, { headers });
  console.log(`[Org Me] Status: ${orgMe.status}, Body:`, await orgMe.json());

  // 6. List resources initially
  console.log('\n6. Getting resources list...');
  const resourcesList1 = await fetch(`${base}/resources`, { headers });
  const res1Result = await resourcesList1.json();
  console.log(`[List Resources] Status: ${resourcesList1.status}, Count: ${res1Result.data.length}`);

  // 7. Create Resource
  console.log('\n7. Creating a new resource (Conference Room)...');
  const createResource = await fetch(`${base}/resources`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      name: 'Meeting Room Alpha',
      description: 'A cozy workspace with a projector.',
      capacity: 8
    })
  });
  const resourceResult = await createResource.json();
  console.log(`[Create Resource] Status: ${createResource.status}, Body:`, resourceResult);
  if (createResource.status !== 201) {
    throw new Error(`Create resource failed with status ${createResource.status}`);
  }

  const resourceId = resourceResult.data.id;

  // 8. List resources after creation
  console.log('\n8. Listing resources after creation...');
  const resourcesList2 = await fetch(`${base}/resources`, { headers });
  const res2Result = await resourcesList2.json();
  console.log(`[List Resources] Status: ${resourcesList2.status}, Count: ${res2Result.data.length}`);
  const createdRes = res2Result.data.find(r => r.id === resourceId);
  if (!createdRes) {
    throw new Error('Created resource not found in list!');
  }
  console.log('Found resource in list:', createdRes);

  // Use dynamic date/times within working hours to ensure test doesn't fail on boundaries
  const startDay = new Date();
  startDay.setUTCHours(9, 0, 0, 0); // 9:00 AM UTC
  const endDay = new Date();
  endDay.setUTCHours(17, 0, 0, 0); // 5:00 PM UTC
  
  // Make sure they are in the future
  startDay.setUTCDate(startDay.getUTCDate() + 1);
  endDay.setUTCDate(endDay.getUTCDate() + 1);

  const startISO = startDay.toISOString();
  const endISO = endDay.toISOString();

  // 9. Check Availability
  console.log('\n9. Checking availability for the resource...');
  const availUrl = `${base}/availability?resourceId=${resourceId}&start=${encodeURIComponent(startISO)}&end=${encodeURIComponent(endISO)}&durationMinutes=30`;
  const avail = await fetch(availUrl, { headers });
  const availResult = await avail.json();
  console.log(`[Check Availability] Status: ${avail.status}, Slots returned: ${availResult.data?.slots?.length ?? 0}`);
  if (avail.status !== 200 || !availResult.data?.slots || availResult.data.slots.length === 0) {
    throw new Error('Check availability failed or returned 0 available slots!');
  }
  
  // Take the first available slot to book
  const slotToBook = availResult.data.slots[0];
  console.log(`Will attempt to book slot: ${slotToBook.startUtc} to ${slotToBook.endUtc}`);

  // 10. Create Booking
  console.log('\n10. Creating a booking...');
  const booking = await fetch(`${base}/bookings`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      resourceId,
      title: 'Project Kickoff Meeting',
      start: slotToBook.startUtc,
      end: slotToBook.endUtc
    })
  });
  const bookingResult = await booking.json();
  console.log(`[Create Booking] Status: ${booking.status}, Body:`, bookingResult);
  if (booking.status !== 201) {
    throw new Error(`Create booking failed with status ${booking.status}`);
  }

  const bookingId = bookingResult.data.id;

  // 11. Check Availability again (should reflect that the slot is booked)
  console.log('\n11. Re-checking availability after booking...');
  const avail2 = await fetch(availUrl, { headers });
  const avail2Result = await avail2.json();
  const isSlotStillAvailable = avail2Result.data.slots.some(slot => slot.startUtc === slotToBook.startUtc);
  console.log(`[Re-check Availability] Was the booked slot removed? ${!isSlotStillAvailable ? 'YES (Correct)' : 'NO (Incorrect)'}`);
  if (isSlotStillAvailable) {
    throw new Error('Availability engine failed! Booked slot is still marked as available.');
  }

  // 12. Delete Booking
  console.log('\n12. Deleting the booking...');
  const delBooking = await fetch(`${base}/bookings/${bookingId}`, {
    method: 'DELETE',
    headers
  });
  console.log(`[Delete Booking] Status: ${delBooking.status} (Expected: 204 or 200)`);
  if (delBooking.status !== 204 && delBooking.status !== 200) {
    throw new Error(`Delete booking failed with status ${delBooking.status}`);
  }

  // 13. Re-check Availability after deletion (should be available again)
  console.log('\n13. Re-checking availability after deleting the booking...');
  const avail3 = await fetch(availUrl, { headers });
  const avail3Result = await avail3.json();
  const isSlotRestored = avail3Result.data.slots.some(slot => slot.startUtc === slotToBook.startUtc);
  console.log(`[Re-check Availability] Is slot restored? ${isSlotRestored ? 'YES (Correct)' : 'NO (Incorrect)'}`);
  if (!isSlotRestored) {
    throw new Error('Delete booking failed to restore resource availability!');
  }

  console.log('\n=== ALL COMPREHENSIVE TESTS PASSED SUCCESSFULLY! ===');
}

testAll().catch(err => {
  console.error('\n❌ Test failed:', err);
  process.exit(1);
});
