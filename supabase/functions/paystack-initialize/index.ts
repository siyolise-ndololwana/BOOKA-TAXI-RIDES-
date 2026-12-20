import { createClient } from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(status:number,body:Record<string,unknown>)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
const env=(name:string)=>{const value=Deno.env.get(name);if(!value)throw new Error(name+" is not configured");return value;};
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply(405,{error:"Method not allowed"});
 try{
  const authorization=req.headers.get("Authorization");if(!authorization)return reply(401,{error:"Sign in is required"});
  const url=env("SUPABASE_URL"),anon=env("SUPABASE_ANON_KEY"),service=env("SUPABASE_SERVICE_ROLE_KEY");
  const userClient=createClient(url,anon,{global:{headers:{Authorization:authorization}}});
  const {data:{user},error:authError}=await userClient.auth.getUser();if(authError||!user)return reply(401,{error:"Your session is invalid or expired"});
  const body=await req.json();const bookingId=String(body.booking_id??"");const email=String(body.email??"").trim().toLowerCase();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return reply(400,{error:"Enter a valid email address for your Paystack receipt"});
  const admin=createClient(url,service);
  const {data:booking,error:be}=await admin.from("bookings").select("id,passenger_profile_id,status,payment_method").eq("id",bookingId).maybeSingle();if(be)throw be;
  if(!booking||booking.passenger_profile_id!==user.id)return reply(404,{error:"Booking not found"});
  if(booking.status!=="accepted"||booking.payment_method!=="online")return reply(409,{error:"Only accepted online-payment bookings can be paid"});
  const {data:payment,error:pe}=await admin.from("payments").select("id,total_amount,status,provider_reference").eq("booking_id",bookingId).maybeSingle();if(pe)throw pe;
  if(!payment||payment.status!=="pending")return reply(409,{error:"This payment is not awaiting checkout"});
  if(payment.provider_reference)return reply(409,{error:"A checkout already exists for this payment. Check your bookings or contact BOOKA support."});
  const amount=Math.round(Number(payment.total_amount)*100);if(!Number.isSafeInteger(amount)||amount<100)return reply(400,{error:"The payment amount is invalid"});
  const reference="BOOKA_"+payment.id.replaceAll("-","")+"_"+crypto.randomUUID().replaceAll("-","").slice(0,8);
  const appUrl=(Deno.env.get("BOOKA_APP_URL")??"").replace(/\/$/,"");
  const response=await fetch("https://api.paystack.co/transaction/initialize",{method:"POST",headers:{Authorization:"Bearer "+env("PAYSTACK_SECRET_KEY"),"Content-Type":"application/json"},body:JSON.stringify({email,amount,currency:"ZAR",reference,callback_url:appUrl?appUrl+"/payments?reference="+encodeURIComponent(reference):undefined,metadata:{booking_id:bookingId,payment_id:payment.id,user_id:user.id}})});
  const result=await response.json();if(!response.ok||!result.status||!result.data?.authorization_url)return reply(502,{error:result.message??"Paystack could not initialize checkout"});
  const {error:updateError}=await admin.from("payments").update({provider:"paystack",provider_reference:reference,updated_at:new Date().toISOString()}).eq("id",payment.id).eq("status","pending");if(updateError)throw updateError;
  return reply(200,{authorization_url:result.data.authorization_url,reference});
 }catch(error){console.error("paystack-initialize",error);return reply(500,{error:error instanceof Error?error.message:"Payment initialization failed"});}
});
